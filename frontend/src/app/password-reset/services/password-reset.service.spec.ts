import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController,
} from '@angular/common/http/testing';
import { HttpErrorResponse } from '@angular/common/http';
import {
  PasswordResetService,
  toPasswordResetError,
} from './password-reset.service';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(PasswordResetService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('getContact: GET /api/password-reset/contact', () => {
    let result: unknown;
    service.getContact().subscribe((r) => (result = r));
    const req = httpMock.expectOne('/api/password-reset/contact');
    expect(req.request.method).toBe('GET');
    req.flush({ adminContact: null });
    expect(result).toEqual({ adminContact: null });
  });

  it('requestReset: POST requests with { email }', () => {
    service.requestReset('a@b.de').subscribe();
    const req = httpMock.expectOne('/api/password-reset/requests');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'a@b.de' });
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('listRequests: GET requests', () => {
    service.listRequests().subscribe();
    const req = httpMock.expectOne('/api/password-reset/requests');
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('createLink: POST requests/{userId}/link without body', () => {
    let result: unknown;
    service.createLink(7).subscribe((r) => (result = r));
    const req = httpMock.expectOne('/api/password-reset/requests/7/link');
    expect(req.request.method).toBe('POST');
    req.flush({ token: 't', expiresAt: 'x' });
    expect(result).toEqual({ token: 't', expiresAt: 'x' });
  });

  it('discard: DELETE requests/{userId}', () => {
    service.discard(7).subscribe();
    const req = httpMock.expectOne('/api/password-reset/requests/7');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('verifyLink: POST link/verify with token only in body', () => {
    service.verifyLink('tok').subscribe();
    const req = httpMock.expectOne('/api/password-reset/link/verify');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ token: 'tok' });
    expect(req.request.urlWithParams).not.toContain('tok');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('redeem: POST link/redeem with token and both passwords', () => {
    let result: unknown;
    service.redeem('tok', 'pw1', 'pw2').subscribe((r) => (result = r));
    const req = httpMock.expectOne('/api/password-reset/link/redeem');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      token: 'tok',
      newPassword: 'pw1',
      newPasswordRepeat: 'pw2',
    });
    req.flush({ email: 'a@b.de' });
    expect(result).toEqual({ email: 'a@b.de' });
  });

  describe('toPasswordResetError', () => {
    it('maps link_invalid code', () => {
      const err = new HttpErrorResponse({
        status: 400,
        error: { code: 'password_reset.link_invalid', message: 'x' },
      });
      const r = toPasswordResetError(err);
      expect(r.status).toBe(400);
      expect(r.code).toBe('password_reset.link_invalid');
      expect(r.reasons).toEqual([]);
    });

    it('collects all reasons of validation_failed', () => {
      const err = new HttpErrorResponse({
        status: 400,
        error: {
          code: 'password_reset.validation_failed',
          message: 'x',
          details: {
            fields: [
              { field: 'newPassword', reason: 'password_too_short' },
              { field: 'newPasswordRepeat', reason: 'password_mismatch' },
            ],
          },
        },
      });
      expect(toPasswordResetError(err).reasons).toEqual([
        'password_too_short',
        'password_mismatch',
      ]);
    });

    it('leaves code undefined for 401/403 Nest bodies', () => {
      const err = new HttpErrorResponse({
        status: 403,
        error: { statusCode: 403, message: 'Forbidden' },
      });
      const r = toPasswordResetError(err);
      expect(r.status).toBe(403);
      expect(r.code).toBeUndefined();
      expect(r.reasons).toEqual([]);
    });
  });
});
