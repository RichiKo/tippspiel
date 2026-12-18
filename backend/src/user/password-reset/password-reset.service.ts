import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '../user.entity';
import { CLOCK, Clock } from './clock.provider';
import { PasswordResetException } from './password-reset.errors';
import { isRequestOpen } from './password-reset.rules';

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
      .addSelect([
        'user.resetFirstRequestedAt',
        'user.resetLastRequestedAt',
        'user.resetTokenHash',
        'user.resetTokenExpiresAt',
      ])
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
    const data: Partial<UserEntity> = { resetLastRequestedAt: now };
    if (!isRequestOpen(user, now)) {
      data.resetFirstRequestedAt = now;
    }
    await this.userRepository.update(user.id, data);
    this.logger.log(`reset requested for account ${user.id}`);
  }
}
