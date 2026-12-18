import * as bcrypt from 'bcrypt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { HttpException, Logger } from '@nestjs/common';
import { hashResetToken } from './reset-token';
import { UserEntity } from '../user.entity';
import { CLOCK } from './clock.provider';
import { PasswordResetService } from './password-reset.service';

// Typed view on a jest.Mock's recorded calls (keeps the specs lint-clean).
function callsOf(m: jest.Mock): unknown[][] {
  return m.mock.calls as unknown[][];
}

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
    'setParameters',
    'update',
    'set',
  ]) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getMany = jest.fn().mockImplementation(() => Promise.resolve(matches));
  qb.execute = jest.fn().mockResolvedValue({ affected: 1 });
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

  async function failure(p: Promise<unknown>): Promise<HttpException> {
    try {
      await p;
    } catch (e) {
      return e as HttpException;
    }
    throw new Error('expected rejection');
  }

  describe('requestReset', () => {
    const openUser = (): Partial<UserEntity> => ({
      id: 7,
      email: 'user@example.test',
      resetFirstRequestedAt: new Date(NOW.getTime() - 2 * DAY),
      resetLastRequestedAt: new Date(NOW.getTime() - 1 * DAY),
      resetTokenHash: 'hash',
      resetTokenExpiresAt: new Date(NOW.getTime() + 3600_000),
    });

    // Resolves a set() value (raw SQL string, TypeORM function or Date) to text.
    function sqlOf(value: unknown): string {
      if (typeof value === 'function') {
        return String((value as () => unknown)());
      }
      return typeof value === 'string' ? value : '';
    }

    function atomicUpdate() {
      // FIX F-08 / AC-06: exactly one conditional UPDATE by id, no stale write.
      expect(repo.update).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
      expect(qb.update).toHaveBeenCalledTimes(1);
      expect(qb.set).toHaveBeenCalledTimes(1);
      expect(qb.execute).toHaveBeenCalledTimes(1);
      const set = callsOf(qb.set)[0][0] as Record<string, unknown>;
      const params = [
        ...callsOf(qb.setParameter).map((c) => c as [string, unknown]),
        ...callsOf(qb.setParameters).flatMap((c) =>
          Object.entries(c[0] as Record<string, unknown>),
        ),
        ...callsOf(qb.where).flatMap((c) =>
          Object.entries((c[1] ?? {}) as Record<string, unknown>),
        ),
        ...callsOf(qb.andWhere).flatMap((c) =>
          Object.entries((c[1] ?? {}) as Record<string, unknown>),
        ),
      ];
      return { set, params };
    }

    it('AC-01: new request is written as ONE UPDATE with CASE for first and last = now', async () => {
      matches = [{ id: 7, email: 'user@example.test' } as Partial<UserEntity>];
      await service.requestReset('User@Example.test');
      expect(repo.createQueryBuilder).toHaveBeenCalled();
      const { set, params } = atomicUpdate();
      const first = sqlOf(set.resetFirstRequestedAt);
      expect(first).toMatch(/CASE\s+WHEN/i);
      expect(first).toMatch(/THEN\s+"resetFirstRequestedAt"/);
      expect(first).toMatch(/ELSE\s+:now/);
      expect(
        params.some(
          ([k, v]) => k === 'now' && (v as Date).getTime() === NOW.getTime(),
        ),
      ).toBe(true);
      expect(
        set.resetLastRequestedAt === NOW ||
          /^:now$|^\s*:now\s*$/.test(sqlOf(set.resetLastRequestedAt)),
      ).toBe(true);
      expect(set).not.toHaveProperty('resetTokenHash');
      expect(set).not.toHaveProperty('resetTokenExpiresAt');
    });

    it('AC-06: open request goes through the same single UPDATE, link fields untouched', async () => {
      matches = [openUser()];
      await service.requestReset('user@example.test');
      const { set } = atomicUpdate();
      expect(sqlOf(set.resetFirstRequestedAt)).toMatch(/CASE\s+WHEN/i);
      expect(set).not.toHaveProperty('resetTokenHash');
      expect(set).not.toHaveProperty('resetTokenExpiresAt');
    });

    it('G-02: open-request predicate uses cutoff = now - 7 days with >= and a link valid with > now', async () => {
      matches = [{ id: 7, email: 'user@example.test' } as Partial<UserEntity>];
      await service.requestReset('user@example.test');
      const { set, params } = atomicUpdate();
      const first = sqlOf(set.resetFirstRequestedAt);
      expect(first).toMatch(/"resetLastRequestedAt"\s+IS\s+NOT\s+NULL/i);
      expect(first).toMatch(/"resetLastRequestedAt"\s*>=\s*:cutoff/);
      expect(first).toMatch(/"resetTokenExpiresAt"\s*>\s*:now/);
      const cutoff = params.find(([k]) => k === 'cutoff')?.[1] as
        | Date
        | undefined;
      expect(cutoff).toBeInstanceOf(Date);
      expect(cutoff!.getTime()).toBe(NOW.getTime() - 7 * 24 * 60 * 60 * 1000);
    });

    it('UPDATE targets the user by id', async () => {
      matches = [openUser()];
      await service.requestReset('user@example.test');
      const wheres = [...callsOf(qb.where), ...callsOf(qb.andWhere)];
      expect(
        wheres.some(
          (c) =>
            /\bid\b/.test(String(c[0])) &&
            Object.values((c[1] ?? {}) as Record<string, unknown>).includes(7),
        ),
      ).toBe(true);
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
      expect(qb.execute).not.toHaveBeenCalled();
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

describe('PasswordResetService (verify + redeem)', () => {
  const NOW = new Date('2026-06-10T12:00:00.000Z');
  const TOKEN = 'plain-token-value-1234567890abcdef';
  const PASSWORD = 'Sup3r-secret-pw';

  let service: PasswordResetService;
  let linkRows: Array<Partial<UserEntity>>;
  let affected: number;
  let storedEmail: string;
  let logSpies: jest.SpyInstance[];

  const qb: Record<string, jest.Mock> = {};
  for (const m of [
    'select',
    'addSelect',
    'where',
    'andWhere',
    'setParameter',
    'setParameters',
    'update',
    'set',
    'returning',
  ]) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getOne = jest
    .fn()
    .mockImplementation(() => Promise.resolve(linkRows[0] ?? null));
  qb.getMany = jest.fn().mockImplementation(() => Promise.resolve(linkRows));
  qb.getCount = jest
    .fn()
    .mockImplementation(() => Promise.resolve(linkRows.length));
  qb.getExists = jest
    .fn()
    .mockImplementation(() => Promise.resolve(linkRows.length > 0));
  qb.execute = jest.fn().mockImplementation(() =>
    Promise.resolve({
      affected,
      raw: affected ? [{ id: 7, email: storedEmail }] : [],
    }),
  );
  const repo = {
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    update: jest.fn().mockImplementation(() => Promise.resolve({ affected })),
    findOne: jest
      .fn()
      .mockImplementation(() => Promise.resolve(linkRows[0] ?? null)),
    findOneBy: jest
      .fn()
      .mockImplementation(() => Promise.resolve(linkRows[0] ?? null)),
    exists: jest
      .fn()
      .mockImplementation(() => Promise.resolve(linkRows.length > 0)),
    count: jest.fn().mockImplementation(() => Promise.resolve(linkRows.length)),
    save: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    linkRows = [{ id: 7, email: 'Anna@Example.test' }];
    affected = 1;
    storedEmail = 'Anna@Example.test';
    logSpies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(
      (level) => jest.spyOn(Logger.prototype, level).mockImplementation(),
    );
    const module = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        { provide: getRepositoryToken(UserEntity), useValue: repo },
        { provide: CLOCK, useValue: { now: () => NOW } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();
    service = module.get(PasswordResetService);
    logSpies.forEach((spy) => spy.mockClear());
  });

  afterEach(() => logSpies.forEach((spy) => spy.mockRestore()));

  function conditionText(): string {
    return JSON.stringify([
      ...(qb.where.mock.calls as unknown[][]),
      ...(qb.andWhere.mock.calls as unknown[][]),
      ...(qb.setParameter.mock.calls as unknown[][]),
      ...(qb.setParameters.mock.calls as unknown[][]),
      ...(repo.findOne.mock.calls as unknown[][]),
      ...(repo.findOneBy.mock.calls as unknown[][]),
      ...(repo.exists.mock.calls as unknown[][]),
      ...(repo.count.mock.calls as unknown[][]),
    ]);
  }

  function repoTouched(): boolean {
    return [
      repo.createQueryBuilder,
      repo.update,
      repo.findOne,
      repo.findOneBy,
      repo.exists,
      repo.count,
      repo.save,
    ].some((fn) => fn.mock.calls.length > 0);
  }

  async function failure(p: Promise<unknown>): Promise<HttpException> {
    try {
      await p;
    } catch (e) {
      return e as HttpException;
    }
    throw new Error('expected rejection');
  }

  function expectLinkInvalid(e: HttpException): void {
    expect(e.getStatus()).toBe(410);
    expect(e.getResponse()).toEqual({
      code: 'password_reset.link_invalid',
      message: 'Reset link is invalid or expired',
    });
  }

  describe('verify', () => {
    it('AC-15: valid link resolves; lookup uses SHA-256 hash and injected clock, never the plain token', async () => {
      await expect(service.verify(TOKEN)).resolves.toBeUndefined();
      const text = conditionText();
      expect(text).toContain(hashResetToken(TOKEN));
      expect(text).toContain(NOW.toISOString());
      expect(text).not.toContain(TOKEN);
    });

    it('AC-15: unknown/expired/used/replaced/discarded link -> 410 link_invalid without reason', async () => {
      linkRows = [];
      expectLinkInvalid(await failure(service.verify(TOKEN)));
      expectLinkInvalid(await failure(service.verify('garbage')));
    });
  });

  describe('redeem', () => {
    it('AC-13: one conditional UPDATE sets a bcrypt hash and nulls all four reset columns, returns stored email', async () => {
      const result = await service.redeem(TOKEN, PASSWORD, PASSWORD);
      expect(result).toEqual({ email: 'Anna@Example.test' });

      expect(qb.execute).toHaveBeenCalledTimes(1);
      expect(qb.set).toHaveBeenCalledTimes(1);
      const data = (qb.set.mock.calls as unknown[][])[0][0] as Record<
        string,
        unknown
      >;
      expect(data.password).not.toBe(PASSWORD);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      expect(await bcrypt.compare(PASSWORD, data.password as string)).toBe(
        true,
      );
      expect(data).toMatchObject({
        resetFirstRequestedAt: null,
        resetLastRequestedAt: null,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      });
      expect(qb.returning).toHaveBeenCalledWith(['id', 'email']);

      const text = conditionText();
      expect(text).toContain(hashResetToken(TOKEN));
      expect(text).toContain(NOW.toISOString());
      expect(text).not.toContain(TOKEN);
    });

    it('AC-13: success is independent of the 7-day request window (only hash + 6h expiry are conditions)', async () => {
      await service.redeem(TOKEN, PASSWORD, PASSWORD);
      expect(conditionText()).not.toContain('resetLastRequestedAt');
    });

    it('AC-14: new password equal to the old one is allowed (no old-password comparison)', async () => {
      await expect(
        service.redeem(TOKEN, 'oldpassword', 'oldpassword'),
      ).resolves.toEqual({ email: 'Anna@Example.test' });
    });

    it.each([
      ['7 chars', 'a'.repeat(7), 'a'.repeat(7), ['password_too_short']],
      ['73 chars', 'a'.repeat(73), 'a'.repeat(73), ['password_too_long']],
      [
        '37 umlauts (74 bytes, 37 chars)',
        'ä'.repeat(37),
        'ä'.repeat(37),
        ['password_too_long'],
      ],
      ['mismatch', PASSWORD, PASSWORD + 'x', ['password_mismatch']],
      [
        'too short and mismatch',
        'short',
        'other',
        ['password_too_short', 'password_mismatch'],
      ],
    ])(
      'AC-14: %s -> 400 validation_failed, no DB access, link stays valid',
      async (_label, pw, repeat, reasons) => {
        const e = await failure(service.redeem(TOKEN, pw, repeat));
        expect(e.getStatus()).toBe(400);
        const body = e.getResponse() as {
          code: string;
          details: { fields: Array<{ reason: string }> };
        };
        expect(body.code).toBe('password_reset.validation_failed');
        expect(body.details.fields.map((f) => f.reason).sort()).toEqual(
          [...reasons].sort(),
        );
        expect(repoTouched()).toBe(false);
        expect(qb.execute).not.toHaveBeenCalled();
      },
    );

    it('AC-14: 36 umlauts (72 bytes) are accepted', async () => {
      await expect(
        service.redeem(TOKEN, 'ä'.repeat(36), 'ä'.repeat(36)),
      ).resolves.toEqual({ email: 'Anna@Example.test' });
    });

    it('AC-14: 8 and 72 characters are accepted', async () => {
      await expect(
        service.redeem(TOKEN, 'a'.repeat(8), 'a'.repeat(8)),
      ).resolves.toEqual({ email: 'Anna@Example.test' });
      await expect(
        service.redeem(TOKEN, 'b'.repeat(72), 'b'.repeat(72)),
      ).resolves.toEqual({ email: 'Anna@Example.test' });
    });

    it('AC-17: link expired/replaced/discarded since opening (0 rows) -> same 410 link_invalid as AC-15', async () => {
      affected = 0;
      expectLinkInvalid(
        await failure(service.redeem(TOKEN, PASSWORD, PASSWORD)),
      );
    });

    describe('F-12 pre-check before bcrypt', () => {
      let hashSpy: jest.SpyInstance;

      beforeEach(() => {
        hashSpy = jest.spyOn(bcrypt as { hash: unknown }, 'hash' as never);
      });

      afterEach(() => hashSpy.mockRestore());

      it('AC-15/AC-17: unknown/expired token -> 410 link_invalid, bcrypt.hash not called, no UPDATE executed', async () => {
        linkRows = [];
        expectLinkInvalid(
          await failure(service.redeem(TOKEN, PASSWORD, PASSWORD)),
        );
        expect(callsOf(hashSpy as unknown as jest.Mock)).toHaveLength(0);
        expect(qb.update).not.toHaveBeenCalled();
        expect(qb.set).not.toHaveBeenCalled();
        expect(qb.execute).not.toHaveBeenCalled();
        expect(repo.update).not.toHaveBeenCalled();
      });

      it('AC-17: token passes pre-check but UPDATE affects 0 rows (race) -> still 410 link_invalid', async () => {
        affected = 0;
        expectLinkInvalid(
          await failure(service.redeem(TOKEN, PASSWORD, PASSWORD)),
        );
        expect(qb.execute).toHaveBeenCalledTimes(1);
      });

      it('AC-13: valid token -> bcrypt.hash called once, conditional UPDATE executed once', async () => {
        await expect(
          service.redeem(TOKEN, PASSWORD, PASSWORD),
        ).resolves.toEqual({ email: 'Anna@Example.test' });
        expect(callsOf(hashSpy as unknown as jest.Mock)).toHaveLength(1);
        expect(qb.execute).toHaveBeenCalledTimes(1);
      });
    });

    it('QG-1d: success logs the account id only; no token, hash or password in any log call', async () => {
      await service.redeem(TOKEN, PASSWORD, PASSWORD);
      const logged = JSON.stringify(
        logSpies.flatMap((spy) => spy.mock.calls as unknown[][]),
      );
      expect(logged).toContain('password reset completed for account 7');
      expect(logged).not.toContain(TOKEN);
      expect(logged).not.toContain(hashResetToken(TOKEN));
      expect(logged).not.toContain(PASSWORD);
      const data = (qb.set.mock.calls as unknown[][])[0][0] as {
        password: string;
      };
      expect(logged).not.toContain(data.password);
    });
  });
});
