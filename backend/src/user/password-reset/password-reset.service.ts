import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { hash } from 'bcrypt';
import { Repository } from 'typeorm';
import { UserEntity } from '../user.entity';
import { CLOCK, Clock } from './clock.provider';
import { PasswordResetException } from './password-reset.errors';
import {
  isLinkValid,
  isRequestLinkable,
  linkExpiry,
  REQUEST_TTL_MS,
} from './password-reset.rules';
import { generateResetToken, hashResetToken } from './reset-token';

export interface PasswordResetRequest {
  userId: number;
  username: string;
  email: string;
  lastRequestedAt: Date;
  linkExpiresAt: Date | null;
  linkable: boolean;
}

export interface PasswordResetLink {
  token: string;
  expiresAt: Date;
}

export interface PasswordResetRedeemed {
  email: string;
}

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72;
const BCRYPT_COST = 10;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly config: ConfigService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  getContact(): { adminContact: string | null } {
    const raw = this.config.get<string>('PASSWORD_RESET_ADMIN_CONTACT');
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    return { adminContact: trimmed === '' ? null : trimmed };
  }

  async requestReset(email: string): Promise<void> {
    const matches = await this.userRepository
      .createQueryBuilder('user')
      .where('lower(user.email) = lower(:email)', { email })
      .getMany();

    if (matches.length === 0) {
      throw PasswordResetException.accountNotFound();
    }
    if (matches.length > 1) {
      throw PasswordResetException.accountAmbiguous();
    }

    const user = matches[0];
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - REQUEST_TTL_MS);
    // One atomic UPDATE (AC-06): the open-request check runs in the database,
    // so concurrent requests cannot overwrite a fresher first-requested value.
    await this.userRepository
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        resetFirstRequestedAt: () =>
          'CASE WHEN "resetLastRequestedAt" IS NOT NULL AND ("resetLastRequestedAt" >= :cutoff OR "resetTokenExpiresAt" > :now) THEN "resetFirstRequestedAt" ELSE :now END',
        resetLastRequestedAt: now,
      })
      .where('id = :id', { id: matches[0].id })
      .setParameters({ now, cutoff })
      .execute();
    this.logger.log(`reset requested for account ${user.id}`);
  }

  async listOpen(): Promise<PasswordResetRequest[]> {
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - REQUEST_TTL_MS);
    const users = await this.userRepository
      .createQueryBuilder('user')
      .addSelect([
        'user.resetLastRequestedAt',
        'user.resetTokenHash',
        'user.resetTokenExpiresAt',
      ])
      .where('user.resetLastRequestedAt IS NOT NULL')
      .andWhere(
        '(user.resetLastRequestedAt >= :cutoff OR user.resetTokenExpiresAt > :now)',
        { cutoff, now },
      )
      .orderBy('user.resetLastRequestedAt', 'DESC')
      .getMany();

    return users.map((user) => ({
      userId: user.id,
      username: user.username,
      email: user.email,
      lastRequestedAt: user.resetLastRequestedAt as Date,
      linkExpiresAt: isLinkValid(user, now) ? user.resetTokenExpiresAt : null,
      linkable: isRequestLinkable(user, now),
    }));
  }

  async createLink(
    userId: number,
    adminId: number,
  ): Promise<PasswordResetLink> {
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - REQUEST_TTL_MS);
    const token = generateResetToken();
    const expiresAt = linkExpiry(now);
    const result = await this.userRepository
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        resetTokenHash: hashResetToken(token),
        resetTokenExpiresAt: expiresAt,
      })
      .where('id = :id', { id: userId })
      .andWhere('"resetLastRequestedAt" IS NOT NULL')
      .andWhere('"resetLastRequestedAt" >= :cutoff', { cutoff })
      .execute();
    if (!result.affected) {
      throw PasswordResetException.requestNotLinkable();
    }
    this.logger.log(
      `reset link created for account ${userId} by admin ${adminId}`,
    );
    return { token, expiresAt };
  }

  async discard(userId: number, adminId: number): Promise<void> {
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - REQUEST_TTL_MS);
    const result = await this.userRepository
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        resetFirstRequestedAt: null,
        resetLastRequestedAt: null,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      })
      .where('id = :id', { id: userId })
      .andWhere('"resetLastRequestedAt" IS NOT NULL')
      .andWhere(
        '("resetLastRequestedAt" >= :cutoff OR "resetTokenExpiresAt" > :now)',
        { cutoff, now },
      )
      .execute();
    if (!result.affected) {
      throw PasswordResetException.requestNotOpen();
    }
    this.logger.log(
      `reset request discarded for account ${userId} by admin ${adminId}`,
    );
  }

  async verify(token: string): Promise<void> {
    await this.assertLinkValid(token);
  }

  private async assertLinkValid(token: string): Promise<void> {
    const found = await this.userRepository
      .createQueryBuilder('user')
      .where('user.resetTokenHash = :hash', { hash: hashResetToken(token) })
      .andWhere('user.resetTokenExpiresAt > :now', { now: this.clock.now() })
      .getExists();
    if (!found) {
      throw PasswordResetException.linkInvalid();
    }
  }

  async redeem(
    token: string,
    newPassword: string,
    newPasswordRepeat: string,
  ): Promise<PasswordResetRedeemed> {
    const fields: Array<{ field: string; reason: string }> = [];
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      fields.push({ field: 'newPassword', reason: 'password_too_short' });
    }
    if (newPassword.length > PASSWORD_MAX_LENGTH) {
      fields.push({ field: 'newPassword', reason: 'password_too_long' });
    }
    if (newPassword !== newPasswordRepeat) {
      fields.push({
        field: 'newPasswordRepeat',
        reason: 'password_mismatch',
      });
    }
    if (fields.length > 0) {
      throw PasswordResetException.validationFailed(fields);
    }

    // Cheap pre-check (F-12): no bcrypt work for unknown/expired links.
    await this.assertLinkValid(token);

    // bcrypt ships no type declarations (same as user.entity.ts)
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    const password: string = await hash(newPassword, BCRYPT_COST);
    const result = await this.userRepository
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        password,
        resetFirstRequestedAt: null,
        resetLastRequestedAt: null,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      })
      .where('"resetTokenHash" = :hash', { hash: hashResetToken(token) })
      .andWhere('"resetTokenExpiresAt" > :now', { now: this.clock.now() })
      .returning(['id', 'email'])
      .execute();
    const rows = result.raw as Array<{ id: number; email: string }> | undefined;
    if (!result.affected || !rows?.length) {
      throw PasswordResetException.linkInvalid();
    }
    this.logger.log(`password reset completed for account ${rows[0].id}`);
    return { email: rows[0].email };
  }
}
