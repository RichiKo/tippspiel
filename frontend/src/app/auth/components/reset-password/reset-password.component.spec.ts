import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import {
  TranslateFakeLoader,
  TranslateLoader,
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import { of, throwError, Subject } from 'rxjs';
import { PasswordResetService } from '../../../password-reset/services/password-reset.service';
import { ResetPasswordComponent } from './reset-password.component';

describe('ResetPasswordComponent', () => {
  let fixture: ComponentFixture<ResetPasswordComponent>;
  let verifyLink: jasmine.Spy;
  let redeem: jasmine.Spy;
  let replaceState: jasmine.Spy;
  const realReplaceState = history.replaceState.bind(history);

  const err = (status: number, body?: unknown) =>
    new HttpErrorResponse({ status, error: body });

  async function create(hash: string) {
    realReplaceState(null, '', location.pathname + hash);
    replaceState = spyOn(history, 'replaceState');
    await TestBed.configureTestingModule({
      imports: [
        ResetPasswordComponent,
        NoopAnimationsModule,
        TranslateModule.forRoot({
          loader: { provide: TranslateLoader, useClass: TranslateFakeLoader },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: PasswordResetService, useValue: { verifyLink, redeem } },
      ],
    }).compileComponents();
    TestBed.inject(TranslateService).use('de');
    fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';

  function fill(pw: string, repeat: string) {
    const inputs = el().querySelectorAll('input');
    const set = (i: HTMLInputElement, v: string) => {
      i.value = v;
      i.dispatchEvent(new Event('input'));
      i.dispatchEvent(new Event('blur'));
    };
    set(inputs[0] as HTMLInputElement, pw);
    set(inputs[1] as HTMLInputElement, repeat);
    fixture.detectChanges();
  }

  function submit() {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    verifyLink = jasmine.createSpy('verifyLink').and.returnValue(of(undefined));
    redeem = jasmine
      .createSpy('redeem')
      .and.returnValue(of({ email: 'a@b.de' }));
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => realReplaceState(null, '', location.pathname));

  it('reads token from fragment, strips it via replaceState and verifies it', async () => {
    await create('#tok123');
    expect(replaceState).toHaveBeenCalledWith(null, '', location.pathname);
    expect(verifyLink).toHaveBeenCalledOnceWith('tok123');
  });

  it('never stores the token in localStorage/sessionStorage', async () => {
    await create('#tok123');
    fill('abcdefgh', 'abcdefgh');
    submit();
    const dump = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(dump).not.toContain('tok123');
  });

  it('AC-15: no fragment -> invalid message, no request, no form', async () => {
    await create('');
    expect(verifyLink).not.toHaveBeenCalled();
    expect(text()).toContain('passwordReset.errors.link_invalid');
    expect(el().querySelector('form')).toBeNull();
  });

  it('AC-15: verify 410 -> invalid message, no form', async () => {
    verifyLink.and.returnValue(throwError(() => err(410, { code: 'password_reset.link_invalid' })));
    await create('#tok');
    expect(text()).toContain('passwordReset.errors.link_invalid');
    expect(el().querySelector('form')).toBeNull();
  });

  [500, 0].forEach((status) => {
    it(`AC-15/F-06: verify ${status} -> generic error + retry, not invalid message`, async () => {
      verifyLink.and.returnValue(throwError(() => err(status)));
      await create('#tok');
      expect(text()).toContain('passwordReset.errors.generic');
      expect(text()).toContain('passwordReset.reset.retry');
      expect(text()).not.toContain('passwordReset.errors.link_invalid');
      expect(el().querySelector('form')).toBeNull();
    });
  });

  it('AC-15/F-06: verify 400 -> still invalid message, no retry', async () => {
    verifyLink.and.returnValue(throwError(() => err(400)));
    await create('#tok');
    expect(text()).toContain('passwordReset.errors.link_invalid');
    expect(text()).not.toContain('passwordReset.reset.retry');
  });

  it('AC-15/F-06: verify 410 -> no retry button', async () => {
    verifyLink.and.returnValue(throwError(() => err(410)));
    await create('#tok');
    expect(text()).not.toContain('passwordReset.reset.retry');
    expect(el().querySelector('button')).toBeNull();
  });

  it('F-06: retry re-verifies with the same token and shows the form on success', async () => {
    verifyLink.and.returnValues(throwError(() => err(500)), of(undefined));
    await create('#tok123');
    const btn = el().querySelector('button') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    btn.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(verifyLink).toHaveBeenCalledTimes(2);
    expect(verifyLink.calls.argsFor(1)).toEqual(['tok123']);
    expect(el().querySelector('form')).not.toBeNull();
  });

  it('shows form only after verify returns 204', async () => {
    const pending = new Subject<void>();
    verifyLink.and.returnValue(pending);
    await create('#tok');
    expect(el().querySelector('form')).toBeNull();
    expect(text()).toContain('passwordReset.reset.checking');
    pending.next();
    pending.complete();
    fixture.detectChanges();
    expect(el().querySelector('form')).not.toBeNull();
  });

  it('AC-14: 7 chars -> reason too short, no request', async () => {
    await create('#tok');
    fill('1234567', '1234567');
    submit();
    expect(redeem).not.toHaveBeenCalled();
    expect(text()).toContain('passwordReset.reasons.password_too_short');
  });

  it('AC-14: 73 chars -> reason too long, no request', async () => {
    await create('#tok');
    const p = 'a'.repeat(73);
    fill(p, p);
    submit();
    expect(redeem).not.toHaveBeenCalled();
    expect(text()).toContain('passwordReset.reasons.password_too_long');
  });

  it('shows the strength meter for the new password and updates it while typing', async () => {
    await create('#tok');
    const meter = () => el().querySelector('ts-password-strength-meter .strength-meter');
    expect(meter()).not.toBeNull();
    expect(meter()!.getAttribute('data-score')).toBe('0');
    fill('Abcdef1!', '');
    expect(meter()!.getAttribute('data-score')).toBe('4');
  });

  it('T23/AC-14: password field shows the rule as mat-hint', async () => {
    await create('#tok');
    const hint = el().querySelector('mat-form-field mat-hint');
    expect(hint).not.toBeNull();
    expect(hint!.textContent).toContain('passwordReset.reset.passwordHint');
  });

  // Implementer contract: the byte-limit validator sets error key `maxbytes`
  // on the newPassword control (UTF-8 bytes > 72) and maps it to 'password_too_long'.
  it('T23/AC-14: 37 x "ä" (74 UTF-8 bytes) -> too long, control invalid, no request', async () => {
    await create('#tok');
    const p = 'ä'.repeat(37);
    fill(p, p);
    const ctrl = fixture.componentInstance.form.controls.newPassword;
    expect(ctrl.hasError('maxbytes')).toBeTrue();
    submit();
    expect(redeem).not.toHaveBeenCalled();
    expect(text()).toContain('passwordReset.reasons.password_too_long');
  });

  it('T23/AC-14 guard: 36 x "ä" (72 bytes) is valid and submitted', async () => {
    await create('#tok');
    const p = 'ä'.repeat(36);
    fill(p, p);
    const ctrl = fixture.componentInstance.form.controls.newPassword;
    expect(ctrl.valid).toBeTrue();
    submit();
    expect(redeem).toHaveBeenCalledOnceWith('tok', p, p);
  });

  it('T23/AC-14 guard: 72 x "a" is valid and submitted', async () => {
    await create('#tok');
    const p = 'a'.repeat(72);
    fill(p, p);
    expect(fixture.componentInstance.form.controls.newPassword.valid).toBeTrue();
    submit();
    expect(redeem).toHaveBeenCalledOnceWith('tok', p, p);
  });

  it('AC-14: mismatching repeat -> reason mismatch, no request', async () => {
    await create('#tok');
    fill('abcdefgh', 'abcdefgi');
    submit();
    expect(redeem).not.toHaveBeenCalled();
    expect(text()).toContain('passwordReset.reasons.password_mismatch');
  });

  it('AC-14: backend 400 reasons shown, form stays open', async () => {
    redeem.and.returnValue(
      throwError(() =>
        err(400, {
          code: 'password_reset.validation_failed',
          details: { fields: [{ field: 'newPassword', reason: 'password_too_short' }] },
        }),
      ),
    );
    await create('#tok');
    fill('abcdefgh', 'abcdefgh');
    submit();
    expect(text()).toContain('passwordReset.reasons.password_too_short');
    expect(el().querySelector('form')).not.toBeNull();
  });

  it('AC-13: success shows email and login link', async () => {
    await create('#tok');
    fill('abcdefgh', 'abcdefgh');
    submit();
    expect(redeem).toHaveBeenCalledOnceWith('tok', 'abcdefgh', 'abcdefgh');
    expect(text()).toContain('passwordReset.reset.success');
    expect(text()).toContain('passwordReset.reset.toLogin');
    expect(el().querySelector('form')).toBeNull();
    expect(fixture.componentInstance.email()).toBe('a@b.de');
    expect(el().querySelector('a[routerLink]')?.getAttribute('href')).toBe('/');
  });

  it('AC-13: success message interpolates the stored e-mail', async () => {
    await create('#tok');
    TestBed.inject(TranslateService).setTranslation(
      'de',
      { passwordReset: { reset: { success: 'Passwort gesetzt fuer {{email}}' } } },
      true,
    );
    fill('abcdefgh', 'abcdefgh');
    submit();
    expect(text()).toContain('Passwort gesetzt fuer a@b.de');
  });

  it('redeem 500 -> generic error, form stays open, no invalid message', async () => {
    redeem.and.returnValue(throwError(() => err(500)));
    await create('#tok');
    fill('abcdefgh', 'abcdefgh');
    submit();
    expect(text()).toContain('passwordReset.errors.generic');
    expect(text()).not.toContain('passwordReset.errors.link_invalid');
    expect(el().querySelector('form')).not.toBeNull();
  });

  it('AC-17: redeem 410 -> same invalid message as on open', async () => {
    redeem.and.returnValue(throwError(() => err(410, { code: 'password_reset.link_invalid' })));
    await create('#tok');
    fill('abcdefgh', 'abcdefgh');
    submit();
    expect(text()).toContain('passwordReset.errors.link_invalid');
    expect(el().querySelector('form')).toBeNull();
  });

  it('G-11: shared auth styles match the login page (auth-meta, auth-form, full-width)', async () => {
    const pending = new Subject<void>();
    verifyLink.and.returnValue(pending);
    await create('#tok');
    const meta = getComputedStyle(el().querySelector('.auth-meta') as HTMLElement);
    expect(meta.marginTop).toBe('6px');
    expect(meta.marginBottom).withContext('auth-meta like login: margin 6px 0 0').toBe('0px');
    expect(meta.fontSize).toBe('14.4px');
    pending.next();
    pending.complete();
    fixture.detectChanges();
    const form = getComputedStyle(el().querySelector('.auth-form') as HTMLElement);
    expect(form.display).toBe('flex');
    expect(form.flexDirection).toBe('column');
    expect(form.rowGap).toBe('12px');
  });

  describe('G-12: state changes are announced to screen readers', () => {
    const heading = () => el().querySelector('h2')?.textContent ?? '';
    const live = (role: 'status' | 'alert') =>
      Array.from(el().querySelectorAll(`[role="${role}"]`))
        .map((n) => n.textContent ?? '')
        .join(' ');

    it('checking: heading + role=status', async () => {
      verifyLink.and.returnValue(new Subject<void>());
      await create('#tok');
      expect(heading()).toContain('passwordReset.reset.title');
      expect(live('status')).toContain('passwordReset.reset.checking');
    });

    it('invalid link: heading + role=alert', async () => {
      verifyLink.and.returnValue(throwError(() => err(410)));
      await create('#tok');
      expect(heading()).toContain('passwordReset.reset.title');
      expect(live('alert')).toContain('passwordReset.errors.link_invalid');
    });

    it('verify error: heading + role=alert', async () => {
      verifyLink.and.returnValue(throwError(() => err(500)));
      await create('#tok');
      expect(heading()).toContain('passwordReset.reset.title');
      expect(live('alert')).toContain('passwordReset.errors.generic');
    });

    it('validation reasons after submit: role=alert', async () => {
      await create('#tok');
      fill('short', 'other');
      submit();
      expect(live('alert')).toContain('passwordReset.reasons.password_too_short');
    });

    it('success: heading + role=status', async () => {
      await create('#tok');
      fill('abcdefgh', 'abcdefgh');
      submit();
      expect(heading()).toContain('passwordReset.reset.title');
      expect(live('status')).toContain('passwordReset.reset.success');
    });

    it('exactly one heading in the form state', async () => {
      await create('#tok');
      expect(el().querySelectorAll('h2').length).toBe(1);
    });
  });

  it('T22: content is wrapped in the shared auth page container and card', async () => {
    await create('#tok');
    const page = fixture.nativeElement.querySelector('.auth-page') as HTMLElement | null;
    expect(page).not.toBeNull();
    expect(page!.querySelector(':scope > .auth-panel')).not.toBeNull();
  });

  it('double submit: second submit while pending sends only one request', async () => {
    redeem.and.returnValue(new Subject());
    await create('#tok');
    fill('abcdefgh', 'abcdefgh');
    submit();
    submit();
    expect(redeem).toHaveBeenCalledTimes(1);
  });
});
