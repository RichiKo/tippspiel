import { INestApplication, MiddlewareConsumer, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { hash } from 'bcrypt';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { AuthMiddleware } from '../src/user/middlewares/auth.middleware';
import { UserModule } from '../src/user/user.module';

// Explicit opt-in to an isolated database; never use the app's database settings.
const url = process.env.PASSWORD_RESET_TEST_DATABASE_URL;
const integration =
  url && new URL(url).pathname === '/password_reset_test'
    ? describe
    : describe.skip;

const RESET_COLUMNS =
  '"resetFirstRequestedAt", "resetLastRequestedAt", "resetTokenHash", "resetTokenExpiresAt"';
const OLD_PASSWORD = 'old-password-1';
const NEW_PASSWORD = 'new-password-2';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url,
      entities: [__dirname + '/../src/**/*.entity.ts'],
      migrations: [__dirname + '/../src/migrations/*.ts'],
      migrationsRun: true,
      synchronize: false,
    }),
    UserModule,
  ],
})
class PasswordResetTestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AuthMiddleware).forRoutes('*');
  }
}

integration('Password reset (e2e, PostgreSQL)', () => {
  let app: INestApplication;
  let db: DataSource;
  let adminToken: string;
  let userToken: string;
  let oldJwt: string;
  const previousSecret = process.env.JWT_SECRET;

  const http = () => request(app.getHttpServer() as App);
  interface Json {
    token: string;
    email: string;
    code: string;
    details: { fields: unknown[] };
    user: { token: string; email: string } & Record<string, unknown>;
  }
  const body = (res: request.Response) => res.body as Json;
  const call = (method: 'get' | 'post' | 'delete', path: string) =>
    http()[method](path);

  async function login(email: string, password: string) {
    return http().post('/users/login').send({ user: { email, password } });
  }

  async function resetColumns(id: number) {
    const rows: Array<Record<string, unknown>> = await db.query(
      `SELECT ${RESET_COLUMNS} FROM users WHERE id = $1`,
      [id],
    );
    return rows[0];
  }

  async function openRequestAndLink(email: string, id: number) {
    await http().post('/password-reset/requests').send({ email }).expect(204);
    const res = await http()
      .post(`/password-reset/requests/${id}/link`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    return body(res).token;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-test-secret';
    const moduleRef = await Test.createTestingModule({
      imports: [PasswordResetTestModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    db = app.get(DataSource);
  });

  beforeEach(async () => {
    await db.query('TRUNCATE users RESTART IDENTITY CASCADE');
    // bcrypt ships no type declarations (same as password-reset.service.ts)
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    const password: string = await hash(OLD_PASSWORD, 4);
    await db.query(
      `INSERT INTO users (id, username, email, password, role) VALUES
        (1, 'admin', 'admin@example.test', $1, 'admin'),
        (2, 'teilnehmer', 'Teilnehmer@Example.test', $1, 'user')`,
      [password],
    );
    adminToken = body(await login('admin@example.test', OLD_PASSWORD)).user
      .token;
    userToken = body(await login('Teilnehmer@Example.test', OLD_PASSWORD)).user
      .token;
  });

  afterAll(async () => {
    await app?.close();
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  });

  describe('AC-08 authorization of the admin actions', () => {
    const actions: Array<[string, 'get' | 'post' | 'delete', string]> = [
      ['list', 'get', '/password-reset/requests'],
      ['create link', 'post', '/password-reset/requests/2/link'],
      ['discard', 'delete', '/password-reset/requests/2'],
    ];

    it.each(actions)(
      '%s: 401 without token, 403 with participant token, no reset column changed',
      async (_name, method, path) => {
        await http()
          .post('/password-reset/requests')
          .send({ email: 'teilnehmer@example.test' })
          .expect(204);
        const before = await resetColumns(2);

        await call(method, path).expect(401);
        const forbidden = await call(method, path)
          .set('Authorization', `Bearer ${userToken}`)
          .expect(403);
        expect(JSON.stringify(forbidden.body)).not.toContain(
          'teilnehmer@example.test',
        );

        expect(await resetColumns(2)).toEqual(before);
        expect(before.resetTokenHash).toBeNull();
      },
    );
  });

  describe('AC-16 login after reset', () => {
    it('logs in with the new password, rejects the old, keeps earlier JWTs valid', async () => {
      oldJwt = userToken;
      const token = await openRequestAndLink('teilnehmer@example.test', 2);

      const redeem = await http()
        .post('/password-reset/link/redeem')
        .send({
          token,
          newPassword: NEW_PASSWORD,
          newPasswordRepeat: NEW_PASSWORD,
        })
        .expect(200);
      const storedEmail = body(redeem).email;
      expect(storedEmail).toBe('Teilnehmer@Example.test');

      await login(storedEmail, NEW_PASSWORD).then((res) => {
        expect(res.status).toBe(201);
        expect(body(res).user.email).toBe(storedEmail);
      });
      expect((await login(storedEmail, OLD_PASSWORD)).status).toBe(401);

      await http()
        .get('/user')
        .set('Authorization', `Bearer ${oldJwt}`)
        .expect(200);
    });
  });

  describe('AC-15 foreign token', () => {
    it('a token that was never issued is rejected with 410 and leaves the open link and password untouched', async () => {
      await openRequestAndLink('teilnehmer@example.test', 2);
      const before = await resetColumns(2);

      const res = await http()
        .post('/password-reset/link/redeem')
        .send({
          token: 'A'.repeat(43),
          newPassword: NEW_PASSWORD,
          newPasswordRepeat: NEW_PASSWORD,
        })
        .expect(410);
      expect(body(res).code).toBe('password_reset.link_invalid');

      expect(await resetColumns(2)).toEqual(before);
      expect(
        (await login('Teilnehmer@Example.test', OLD_PASSWORD)).status,
      ).toBe(201);
    });
  });

  describe('QG-1b parallel redeem', () => {
    it('exactly one of two parallel redeems succeeds; link columns are NULL afterwards', async () => {
      const token = await openRequestAndLink('teilnehmer@example.test', 2);
      const send = (pw: string) =>
        http()
          .post('/password-reset/link/redeem')
          .send({ token, newPassword: pw, newPasswordRepeat: pw });

      const results = await Promise.all([
        send('parallel-pass-1'),
        send('parallel-pass-2'),
      ]);
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 410]);
      const loser = results.find((r) => r.status === 410);
      expect(body(loser as request.Response).code).toBe(
        'password_reset.link_invalid',
      );

      expect(await resetColumns(2)).toEqual({
        resetFirstRequestedAt: null,
        resetLastRequestedAt: null,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      });
    });
  });

  describe('F-08 requestReset is one atomic conditional UPDATE', () => {
    it('sequential: request after admin discard starts a new request (first = last)', async () => {
      await http()
        .post('/password-reset/requests')
        .send({ email: 'teilnehmer@example.test' })
        .expect(204);
      await http()
        .delete('/password-reset/requests/2')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);
      await http()
        .post('/password-reset/requests')
        .send({ email: 'teilnehmer@example.test' })
        .expect(204);

      const cols = await resetColumns(2);
      expect(cols.resetFirstRequestedAt).not.toBeNull();
      expect(cols.resetLastRequestedAt).not.toBeNull();
      expect(cols.resetFirstRequestedAt).toEqual(cols.resetLastRequestedAt);
    });

    it('interleaved: discard between account lookup and UPDATE -> 204, first = last, no CHECK violation', async () => {
      await http()
        .post('/password-reset/requests')
        .send({ email: 'teilnehmer@example.test' })
        .expect(204);
      let interleaved = false;
      const spy = jest
        .spyOn(SelectQueryBuilder.prototype, 'getMany')
        .mockImplementationOnce(async function (
          this: SelectQueryBuilder<ObjectLiteral>,
        ) {
          const { entities } = await this.getRawAndEntities();
          // The admin discards the open request right after requestReset has read the account.
          await db.query(
            `UPDATE users SET ${RESET_COLUMNS.split(', ')
              .map((c) => `${c} = NULL`)
              .join(', ')} WHERE id = 2`,
          );
          interleaved = true;
          return entities;
        });
      try {
        await http()
          .post('/password-reset/requests')
          .send({ email: 'teilnehmer@example.test' })
          .expect(204);
      } finally {
        spy.mockRestore();
      }
      expect(interleaved).toBe(true);

      const cols = await resetColumns(2);
      expect(cols.resetFirstRequestedAt).not.toBeNull();
      expect(cols.resetFirstRequestedAt).toEqual(cols.resetLastRequestedAt);
    });

    it('second request while open keeps first and advances last (AC-06)', async () => {
      await http()
        .post('/password-reset/requests')
        .send({ email: 'teilnehmer@example.test' })
        .expect(204);
      const before = await resetColumns(2);
      await new Promise((r) => setTimeout(r, 20));
      await http()
        .post('/password-reset/requests')
        .send({ email: 'Teilnehmer@Example.test' })
        .expect(204);
      const after = await resetColumns(2);

      expect(after.resetFirstRequestedAt).toEqual(before.resetFirstRequestedAt);
      expect((after.resetLastRequestedAt as Date).getTime()).toBeGreaterThan(
        (before.resetLastRequestedAt as Date).getTime(),
      );
    });
  });

  describe('G-02 requestReset 7-day boundary on the real database (AC-06)', () => {
    async function setRequestedDaysAgo(days: number) {
      await db.query(
        `UPDATE users SET "resetFirstRequestedAt" = now() - make_interval(days => $1),
           "resetLastRequestedAt" = now() - make_interval(days => $1) WHERE id = 2`,
        [days],
      );
    }
    const request = () =>
      http()
        .post('/password-reset/requests')
        .send({ email: 'teilnehmer@example.test' })
        .expect(204);

    it('last request 8 days ago, no link: a new request starts over (first = last = now)', async () => {
      await request();
      await setRequestedDaysAgo(8);
      const startedAt = Date.now();
      await request();

      const cols = await resetColumns(2);
      expect(cols.resetFirstRequestedAt).toEqual(cols.resetLastRequestedAt);
      expect(
        (cols.resetFirstRequestedAt as Date).getTime(),
      ).toBeGreaterThanOrEqual(startedAt - 5000);
    });

    it('last request 6 days ago, no link: still open, first is kept', async () => {
      await request();
      await setRequestedDaysAgo(6);
      const before = await resetColumns(2);
      await request();

      const after = await resetColumns(2);
      expect(after.resetFirstRequestedAt).toEqual(before.resetFirstRequestedAt);
      expect((after.resetLastRequestedAt as Date).getTime()).toBeGreaterThan(
        (before.resetLastRequestedAt as Date).getTime(),
      );
    });

    it('last request 8 days ago but link still valid: still open, first and link kept', async () => {
      await openRequestAndLink('teilnehmer@example.test', 2);
      await setRequestedDaysAgo(8);
      const before = await resetColumns(2);
      await request();

      const after = await resetColumns(2);
      expect(after.resetFirstRequestedAt).toEqual(before.resetFirstRequestedAt);
      expect(after.resetTokenHash).toEqual(before.resetTokenHash);
      expect(after.resetTokenExpiresAt).toEqual(before.resetTokenExpiresAt);
      expect(after.resetTokenHash).not.toBeNull();
    });
  });

  describe('QG-1d no reset data in responses', () => {
    it('login and profile responses contain no reset* keys', async () => {
      await openRequestAndLink('teilnehmer@example.test', 2);
      const loginRes = await login('Teilnehmer@Example.test', OLD_PASSWORD);
      const profile = await http()
        .get('/user')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      for (const res of [loginRes, profile]) {
        const keys = Object.keys(body(res).user);
        expect(keys.filter((k) => k.startsWith('reset'))).toEqual([]);
        expect(keys).not.toContain('password');
      }
    });
  });

  describe('additional fields', () => {
    it('rejects POST /password-reset/requests with an extra role field', async () => {
      const res = await http()
        .post('/password-reset/requests')
        .send({ email: 'teilnehmer@example.test', role: 'admin' })
        .expect(400);
      expect(body(res).code).toBe('password_reset.validation_failed');
      expect(body(res).details.fields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'role', reason: 'not_allowed' }),
        ]),
      );
      expect((await resetColumns(2)).resetLastRequestedAt).toBeNull();
    });
  });
});
