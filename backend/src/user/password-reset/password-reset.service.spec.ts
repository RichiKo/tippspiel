import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { HttpException, Logger } from '@nestjs/common';
import { hashResetToken } from './reset-token';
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
  for (const m of [
    'select',
    'addSelect',
    'where',
    'andWhere',
    'setParameter',
  ]) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getMany = jest.fn().mockImplementation(() => Promise.resolve(matches));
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
    const calls: unknown[][] = [
      ...(repo.update.mock.calls as unknown[][]),
      ...(repo.save.mock.calls as unknown[][]),
    ];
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
      expect(service.getContact()).toEqual({
        adminContact: 'admin@example.test',
      });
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

describe('PasswordResetService (admin: list, link, discard)', () => {
  const NOW = new Date('2026-06-10T12:00:00.000Z');
  const DAY = 24 * 60 * 60 * 1000;
  const HOUR = 60 * 60 * 1000;

  let service: PasswordResetService;
  let rows: Array<Partial<UserEntity>>;
  let affected: number;
  let logSpy: jest.SpyInstance;

  const qb: Record<string, jest.Mock> = {};
  for (const m of [
    'select',
    'addSelect',
    'where',
    'andWhere',
    'orderBy',
    'addOrderBy',
    'setParameter',
    'setParameters',
    'update',
    'set',
  ]) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getMany = jest.fn().mockImplementation(() => Promise.resolve(rows));
  qb.execute = jest
    .fn()
    .mockImplementation(() => Promise.resolve({ affected }));
  const repo = {
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    update: jest.fn().mockImplementation(() => Promise.resolve({ affected })),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    rows = [];
    affected = 1;
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const module = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        { provide: getRepositoryToken(UserEntity), useValue: repo },
        { provide: CLOCK, useValue: { now: () => NOW } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();
    service = module.get(PasswordResetService);
    logSpy.mockClear(); // ignore Nest's own bootstrap log; only the service's calls count
  });

  afterEach(() => logSpy.mockRestore());

  function written(): Record<string, unknown> {
    const setCalls = qb.set.mock.calls as unknown[][];
    const updCalls = repo.update.mock.calls as unknown[][];
    expect(setCalls.length + updCalls.length).toBe(1);
    return (
      setCalls.length ? setCalls[0][0] : updCalls[0][updCalls[0].length - 1]
    ) as Record<string, unknown>;
  }

  function conditionText(): string {
    return JSON.stringify([
      ...(qb.where.mock.calls as unknown[][]),
      ...(qb.andWhere.mock.calls as unknown[][]),
      ...(qb.setParameter.mock.calls as unknown[][]),
      ...(qb.setParameters.mock.calls as unknown[][]),
      ...(repo.update.mock.calls as unknown[][]),
    ]);
  }

  async function failure(p: Promise<unknown>): Promise<HttpException> {
    try {
      await p;
    } catch (e) {
      return e as HttpException;
    }
    throw new Error('expected rejection');
  }

  describe('listOpen', () => {
    it('AC-07: maps rows, newest first, linkExpiresAt only for valid link, linkable flag, no first-requested', async () => {
      rows = [
        {
          id: 1,
          username: 'anna',
          email: 'Anna@Example.test',
          resetFirstRequestedAt: new Date(NOW.getTime() - 3 * DAY),
          resetLastRequestedAt: new Date(NOW.getTime() - 1 * DAY),
          resetTokenHash: 'h1',
          resetTokenExpiresAt: new Date(NOW.getTime() + HOUR),
        },
        {
          id: 2,
          username: 'bob',
          email: 'bob@example.test',
          resetFirstRequestedAt: new Date(NOW.getTime() - 9 * DAY),
          resetLastRequestedAt: new Date(NOW.getTime() - 8 * DAY),
          resetTokenHash: 'h2',
          resetTokenExpiresAt: new Date(NOW.getTime() + 60_000),
        },
        {
          id: 3,
          username: 'cy',
          email: 'cy@example.test',
          resetFirstRequestedAt: new Date(NOW.getTime() - 6 * DAY),
          resetLastRequestedAt: new Date(NOW.getTime() - 5 * DAY),
          resetTokenHash: 'h3',
          resetTokenExpiresAt: new Date(NOW.getTime() - 1000),
        },
      ] as Array<Partial<UserEntity>>;

      const result = await service.listOpen();

      expect(result).toEqual([
        {
          userId: 1,
          username: 'anna',
          email: 'Anna@Example.test',
          lastRequestedAt: new Date(NOW.getTime() - 1 * DAY),
          linkExpiresAt: new Date(NOW.getTime() + HOUR),
          linkable: true,
        },
        {
          userId: 2,
          username: 'bob',
          email: 'bob@example.test',
          lastRequestedAt: new Date(NOW.getTime() - 8 * DAY),
          linkExpiresAt: new Date(NOW.getTime() + 60_000),
          linkable: false,
        },
        {
          userId: 3,
          username: 'cy',
          email: 'cy@example.test',
          lastRequestedAt: new Date(NOW.getTime() - 5 * DAY),
          linkExpiresAt: null,
          linkable: true,
        },
      ]);
      for (const r of result) {
        expect(r).not.toHaveProperty('resetFirstRequestedAt');
        expect(r).not.toHaveProperty('firstRequestedAt');
      }
    });

    it('AC-07: query orders by last request DESC and filters against the injected clock', async () => {
      await service.listOpen();
      expect(qb.orderBy).toHaveBeenCalledWith(
        expect.stringContaining('resetLastRequestedAt'),
        'DESC',
      );
      const text = conditionText();
      expect(text).toContain('resetLastRequestedAt');
      expect(text).toContain('resetTokenExpiresAt');
      expect(text).toContain(NOW.toISOString());
      expect(text).toContain(new Date(NOW.getTime() - 7 * DAY).toISOString());
    });

    it('AC-07: empty list', async () => {
      await expect(service.listOpen()).resolves.toEqual([]);
    });
  });

  describe('createLink', () => {
    it('AC-09: linkable request -> plaintext token + expiry now+6h; only hash stored; token not logged', async () => {
      const result = await service.createLink(7, 99);

      expect(result.expiresAt).toEqual(new Date(NOW.getTime() + 6 * HOUR));
      expect(typeof result.token).toBe('string');
      expect(result.token.length).toBeGreaterThan(20);

      const data = written();
      expect(data.resetTokenHash).toBe(hashResetToken(result.token));
      expect(data.resetTokenExpiresAt).toEqual(result.expiresAt);
      expect(JSON.stringify(data)).not.toContain(result.token);
      expect(conditionText()).not.toContain(result.token);

      const logged = JSON.stringify(logSpy.mock.calls);
      expect(logged).toContain('7');
      expect(logged).toContain('99');
      expect(logged).not.toContain(result.token);
      expect(logged).not.toContain(hashResetToken(result.token));
    });

    it('AC-09/AC-11: update is conditional on last request within 7 days of the injected clock', async () => {
      await service.createLink(7, 99);
      const text = conditionText();
      expect(text).toContain('resetLastRequestedAt');
      expect(text).toContain(new Date(NOW.getTime() - 7 * DAY).toISOString());
    });

    it('AC-11: a second link yields a different token and hash (overwrites the previous one)', async () => {
      const a = await service.createLink(7, 99);
      const b = await service.createLink(7, 99);
      expect(b.token).not.toBe(a.token);
      expect(qb.set.mock.calls.length + repo.update.mock.calls.length).toBe(2);
    });

    it('AC-10: no linkable request (0 rows affected) -> 409 request_not_linkable, nothing logged', async () => {
      affected = 0;
      const e = await failure(service.createLink(7, 99));
      expect(e.getStatus()).toBe(409);
      expect(e.getResponse()).toMatchObject({
        code: 'password_reset.request_not_linkable',
        message: 'A reset link requires a reset request within the last 7 days',
      });
      expect(logSpy).not.toHaveBeenCalled();
    });

    it('edge: unknown userId behaves like not linkable (409, no 404)', async () => {
      affected = 0;
      const e = await failure(service.createLink(424242, 99));
      expect(e.getStatus()).toBe(409);
    });
  });

  describe('discard', () => {
    it('AC-12: open request -> all four reset columns set to null, logged with ids', async () => {
      await expect(service.discard(7, 99)).resolves.toBeUndefined();
      const data = written();
      expect(data).toEqual({
        resetFirstRequestedAt: null,
        resetLastRequestedAt: null,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      });
      const logged = JSON.stringify(logSpy.mock.calls);
      expect(logged).toContain('7');
      expect(logged).toContain('99');
    });

    it('AC-12/AC-10: update is conditional on the request being open (clock-based)', async () => {
      await service.discard(7, 99);
      const text = conditionText();
      expect(text).toContain('resetLastRequestedAt');
      expect(text).toContain('resetTokenExpiresAt');
      expect(text).toContain(NOW.toISOString());
    });

    it('edge: not open / unknown userId (0 rows affected) -> 409 request_not_open', async () => {
      affected = 0;
      const e = await failure(service.discard(7, 99));
      expect(e.getStatus()).toBe(409);
      expect(e.getResponse()).toMatchObject({
        code: 'password_reset.request_not_open',
        message: 'No open reset request for this account',
      });
      expect(logSpy).not.toHaveBeenCalled();
    });
  });
});
