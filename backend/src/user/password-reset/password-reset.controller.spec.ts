import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response } from 'express';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { UserRole } from '../user-rolle.enum';
import { PasswordResetController } from './password-reset.controller';
import { PasswordResetException } from './password-reset.errors';
import { PasswordResetService } from './password-reset.service';

describe('PasswordResetController HTTP API', () => {
  const service = {
    getContact: jest.fn(),
    requestReset: jest.fn(),
    listOpen: jest.fn(),
    createLink: jest.fn(),
    discard: jest.fn(),
    verify: jest.fn(),
    redeem: jest.fn(),
  };
  const adminRoutes = [
    { method: 'get', path: '/password-reset/requests' },
    { method: 'post', path: '/password-reset/requests/5/link' },
    { method: 'delete', path: '/password-reset/requests/5' },
  ] as const;
  let app: INestApplication<App>;

  const http = (): App => app.getHttpServer();

  function fieldsOf(body: unknown): unknown {
    const b = body as {
      code: string;
      details: { fields: unknown[] };
    };
    expect(b.code).toBe('password_reset.validation_failed');
    return b.details.fields;
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PasswordResetController],
      providers: [{ provide: PasswordResetService, useValue: service }],
    }).compile();
    app = module.createNestApplication<INestApplication<App>>();
    app.use(
      (
        req: Request & { user?: { id: number; role: string } },
        _res: Response,
        next: NextFunction,
      ) => {
        const role = req.header('x-test-role');
        if (role) req.user = { id: 42, role };
        next();
      },
    );
    await app.listen(0, '127.0.0.1');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    service.getContact.mockReturnValue({ adminContact: 'a@example.test' });
    service.requestReset.mockResolvedValue(undefined);
    service.listOpen.mockResolvedValue([]);
    service.createLink.mockResolvedValue({
      token: 't',
      expiresAt: new Date('2026-06-10T12:00:00.000Z'),
    });
    service.discard.mockResolvedValue(undefined);
    service.verify.mockResolvedValue(undefined);
    service.redeem.mockResolvedValue({ email: 'a@example.test' });
  });

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    await app.close();
  });

  const noServiceCalls = (): void =>
    Object.values(service).forEach((m) => expect(m).not.toHaveBeenCalled());

  describe('success statuses', () => {
    it('GET /password-reset/contact -> 200 without login', async () => {
      await request(http())
        .get('/password-reset/contact')
        .expect(200, { adminContact: 'a@example.test' });
    });

    it('POST /password-reset/requests -> 204', async () => {
      await request(http())
        .post('/password-reset/requests')
        .send({ email: 'max@example.test' })
        .expect(204);
      expect(service.requestReset).toHaveBeenCalledWith('max@example.test');
    });

    it('GET /password-reset/requests -> 200 for admin', async () => {
      await request(http())
        .get('/password-reset/requests')
        .set('x-test-role', UserRole.ADMIN)
        .expect(200, []);
    });

    it('POST /password-reset/requests/:userId/link -> 201 with admin id', async () => {
      await request(http())
        .post('/password-reset/requests/5/link')
        .set('x-test-role', UserRole.SUPER_ADMIN)
        .expect(201);
      expect(service.createLink).toHaveBeenCalledWith(5, 42);
    });

    it('DELETE /password-reset/requests/:userId -> 204', async () => {
      await request(http())
        .delete('/password-reset/requests/5')
        .set('x-test-role', UserRole.ADMIN)
        .expect(204);
      expect(service.discard).toHaveBeenCalledWith(5, 42);
    });

    it('POST /password-reset/link/verify -> 204', async () => {
      await request(http())
        .post('/password-reset/link/verify')
        .send({ token: 'abc' })
        .expect(204);
      expect(service.verify).toHaveBeenCalledWith('abc');
    });

    it('POST /password-reset/link/redeem -> 200', async () => {
      await request(http())
        .post('/password-reset/link/redeem')
        .send({
          token: 'abc',
          newPassword: 'password1',
          newPasswordRepeat: 'password1',
        })
        .expect(200, { email: 'a@example.test' });
      expect(service.redeem).toHaveBeenCalledWith(
        'abc',
        'password1',
        'password1',
      );
    });

    it('passes service errors through with their status', async () => {
      service.requestReset.mockRejectedValue(
        PasswordResetException.accountNotFound(),
      );
      await request(http())
        .post('/password-reset/requests')
        .send({ email: 'x@example.test' })
        .expect(404);
      service.verify.mockRejectedValue(PasswordResetException.linkInvalid());
      await request(http())
        .post('/password-reset/link/verify')
        .send({ token: 'abc' })
        .expect(410);
    });
  });

  describe('AC-04 validation envelope', () => {
    it.each([
      [{ email: '' }, 'required'],
      [{ email: 'abc' }, 'email_invalid'],
      [{}, 'required'],
    ])('rejects %j with reason %s', async (body, reason) => {
      const res = await request(http())
        .post('/password-reset/requests')
        .send(body)
        .expect(400);
      expect(fieldsOf(res.body)).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'email' })]),
      );
      expect(JSON.stringify(res.body)).toContain(reason);
      noServiceCalls();
    });

    it('rejects an unallowed extra field with not_allowed', async () => {
      const res = await request(http())
        .post('/password-reset/requests')
        .send({ email: 'max@example.test', role: 'admin' })
        .expect(400);
      expect(fieldsOf(res.body)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'role', reason: 'not_allowed' }),
        ]),
      );
      noServiceCalls();
    });

    it('reports all password reasons at once on redeem', async () => {
      const res = await request(http())
        .post('/password-reset/link/redeem')
        .send({ token: 'abc', newPassword: 'short', newPasswordRepeat: 'x' })
        .expect(400);
      const text = JSON.stringify(fieldsOf(res.body));
      expect(text).toContain('password_too_short');
      expect(text).toContain('password_mismatch');
      noServiceCalls();
    });

    it.each([
      [
        'both password fields',
        { token: 'abc' },
        ['newPassword', 'newPasswordRepeat'],
      ],
      [
        'the repeat only',
        { token: 'abc', newPassword: 'a'.repeat(8) },
        ['newPasswordRepeat'],
      ],
      [
        'the password only',
        { token: 'abc', newPasswordRepeat: 'a'.repeat(8) },
        ['newPassword'],
      ],
    ])(
      'AC-14: missing %s on redeem -> only reason required',
      async (_label, body, missing) => {
        const res = await request(http())
          .post('/password-reset/link/redeem')
          .send(body)
          .expect(400);
        const fields = fieldsOf(res.body) as Array<{
          field: string;
          reason: string;
        }>;
        expect(
          [...fields].sort((a, b) => a.field.localeCompare(b.field)),
        ).toEqual(missing.map((field) => ({ field, reason: 'required' })));
        noServiceCalls();
      },
    );

    it.each([
      ['a number', 12345678],
      ['an array', ['a'.repeat(8)]],
      ['an object', { value: 'a'.repeat(8) }],
    ])(
      'G-05: password as %s on redeem -> exactly one reason invalid per field',
      async (_label, value) => {
        const res = await request(http())
          .post('/password-reset/link/redeem')
          .send({ token: 'abc', newPassword: value, newPasswordRepeat: value })
          .expect(400);
        const fields = fieldsOf(res.body) as Array<{
          field: string;
          reason: string;
        }>;
        expect(
          [...fields].sort((a, b) => a.field.localeCompare(b.field)),
        ).toEqual([
          { field: 'newPassword', reason: 'invalid' },
          { field: 'newPasswordRepeat', reason: 'invalid' },
        ]);
        noServiceCalls();
      },
    );

    it.each([
      ['37 x a-umlaut (74 bytes)', 'ä'.repeat(37)],
      ['73 ASCII chars (73 bytes)', 'a'.repeat(73)],
    ])('AC-14: %s on redeem -> password_too_long', async (_label, password) => {
      const res = await request(http())
        .post('/password-reset/link/redeem')
        .send({
          token: 'abc',
          newPassword: password,
          newPasswordRepeat: password,
        })
        .expect(400);
      expect(fieldsOf(res.body)).toEqual([
        { field: 'newPassword', reason: 'password_too_long' },
      ]);
      noServiceCalls();
    });

    it.each([
      ['36 x a-umlaut (72 bytes)', 'ä'.repeat(36)],
      ['72 ASCII chars (72 bytes)', 'a'.repeat(72)],
    ])('AC-14: %s on redeem -> accepted', async (_label, password) => {
      await request(http())
        .post('/password-reset/link/redeem')
        .send({
          token: 'abc',
          newPassword: password,
          newPasswordRepeat: password,
        })
        .expect(200);
      expect(service.redeem).toHaveBeenCalledTimes(1);
    });

    it('rejects a missing token on verify', async () => {
      await request(http())
        .post('/password-reset/link/verify')
        .send({})
        .expect(400);
      noServiceCalls();
    });

    it.each(['abc', '0', '-1'])('rejects userId %s', async (id) => {
      const res = await request(http())
        .delete(`/password-reset/requests/${id}`)
        .set('x-test-role', UserRole.ADMIN)
        .expect(400);
      expect(fieldsOf(res.body)).toEqual([
        { field: 'userId', reason: 'invalid' },
      ]);
      noServiceCalls();
    });
  });

  describe('AC-08 admin guards', () => {
    it.each(adminRoutes)(
      'rejects anonymous $method $path with 401',
      async (route) => {
        await request(http())[route.method](route.path).expect(401);
        noServiceCalls();
      },
    );

    it.each(adminRoutes)(
      'rejects non-admin $method $path with 403',
      async (route) => {
        await request(http())
          [route.method](route.path)
          .set('x-test-role', UserRole.USER)
          .expect(403);
        noServiceCalls();
      },
    );
  });
});
