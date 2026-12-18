import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { HttpException } from '@nestjs/common';
import { UserEntity } from '../user.entity';
import { CLOCK } from './clock.provider';
import { PasswordResetService } from './password-reset.service';

describe('PasswordResetService (request + contact)', () => {
  const NOW = new Date('2026-06-10T12:00:00.000Z');
  const DAY = 24 * 60 * 60 * 1000;

  let service: PasswordResetService;
  let matches: Array<Partial<UserEntity>>;
  let adminContact: string | undefined;

  const qb: Record<string, jest.Mock> = {};
  for (const m of ['select', 'addSelect', 'where', 'andWhere', 'setParameter']) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getMany = jest.fn().mockImplementation(async () => matches);
  const repo = {
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    save: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    matches = [];
    adminContact = 'admin@example.test';
    const module = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        { provide: getRepositoryToken(UserEntity), useValue: repo },
        { provide: CLOCK, useValue: { now: () => NOW } },
        {
          provide: ConfigService,
          useValue: { get: jest.fn(() => adminContact) },
        },
      ],
    }).compile();
    service = module.get(PasswordResetService);
  });

  function written(): Record<string, unknown> {
    const calls = [...repo.update.mock.calls, ...repo.save.mock.calls];
    expect(calls).toHaveLength(1);
    const arg = calls[0][calls[0].length - 1] as Record<string, unknown>;
    return arg;
  }

  async function failure(p: Promise<unknown>): Promise<HttpException> {
    try {
      await p;
    } catch (e) {
      return e as HttpException;
    }
    throw new Error('expected rejection');
  }

  describe('requestReset', () => {
    it('AC-01: no open request sets first and last to now (mixed-case email)', async () => {
      matches = [
        {
          id: 7,
          email: 'user@example.test',
          resetFirstRequestedAt: null,
          resetLastRequestedAt: null,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        } as Partial<UserEntity>,
      ];
      await service.requestReset('User@Example.test');
      expect(repo.createQueryBuilder).toHaveBeenCalled();
      const data = written();
      expect(data.resetFirstRequestedAt).toEqual(NOW);
      expect(data.resetLastRequestedAt).toEqual(NOW);
      expect(data).not.toHaveProperty('resetTokenHash');
      expect(data).not.toHaveProperty('resetTokenExpiresAt');
    });

    it('edge: expired old request (>7d, no valid link) counts as new', async () => {
      matches = [
        {
          id: 7,
          resetFirstRequestedAt: new Date(NOW.getTime() - 9 * DAY),
          resetLastRequestedAt: new Date(NOW.getTime() - 8 * DAY),
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        } as Partial<UserEntity>,
      ];
      await service.requestReset('user@example.test');
      const data = written();
      expect(data.resetFirstRequestedAt).toEqual(NOW);
      expect(data.resetLastRequestedAt).toEqual(NOW);
    });

    it('AC-06: open request only refreshes last, no link field written', async () => {
      matches = [
        {
          id: 7,
          resetFirstRequestedAt: new Date(NOW.getTime() - 2 * DAY),
          resetLastRequestedAt: new Date(NOW.getTime() - 1 * DAY),
          resetTokenHash: 'hash',
          resetTokenExpiresAt: new Date(NOW.getTime() + 3600_000),
        } as Partial<UserEntity>,
      ];
      await service.requestReset('user@example.test');
      const data = written();
      expect(data.resetLastRequestedAt).toEqual(NOW);
      expect(data).not.toHaveProperty('resetFirstRequestedAt');
      expect(data).not.toHaveProperty('resetTokenHash');
      expect(data).not.toHaveProperty('resetTokenExpiresAt');
    });

    it('AC-03: no account -> 404 account_not_found, nothing saved', async () => {
      const e = await failure(service.requestReset('nobody@example.test'));
      expect(e.getStatus()).toBe(404);
      expect(e.getResponse()).toMatchObject({
        code: 'password_reset.account_not_found',
        message: 'No account with this email',
      });
      expect(repo.update).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('AC-05: several accounts -> 409 account_ambiguous, nothing saved', async () => {
      matches = [
        { id: 1, email: 'User@example.test' },
        { id: 2, email: 'user@example.test' },
      ];
      const e = await failure(service.requestReset('user@example.test'));
      expect(e.getStatus()).toBe(409);
      expect(e.getResponse()).toMatchObject({
        code: 'password_reset.account_ambiguous',
        message: 'Email matches more than one account',
      });
      expect(repo.update).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('getContact', () => {
    it('AC-02: returns trimmed configured contact', () => {
      adminContact = '  admin@example.test ';
      expect(service.getContact()).toEqual({ adminContact: 'admin@example.test' });
    });
    it('AC-02: blank contact -> null', () => {
      adminContact = '  ';
      expect(service.getContact()).toEqual({ adminContact: null });
    });
    it('AC-02: missing contact -> null', () => {
      adminContact = undefined;
      expect(service.getContact()).toEqual({ adminContact: null });
    });
  });
});
