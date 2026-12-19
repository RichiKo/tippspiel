import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { RouterLink, provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import {
  TranslateFakeLoader,
  TranslateLoader,
  TranslateModule,
} from '@ngx-translate/core';
import { Subject, of, throwError } from 'rxjs';
import { PasswordResetService } from '../../../password-reset/services/password-reset.service';
import { ForgotPasswordComponent } from './forgot-password.component';

describe('ForgotPasswordComponent', () => {
  let fixture: ComponentFixture<ForgotPasswordComponent>;
  let getContact: jasmine.Spy;
  let requestReset: jasmine.Spy;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const httpError = (status: number, body?: unknown) =>
    throwError(() => new HttpErrorResponse({ status, error: body }));

  async function create(contact: string | null = 'admin@example.test') {
    getContact = jasmine
      .createSpy('getContact')
      .and.returnValue(of({ adminContact: contact }));
    requestReset = jasmine.createSpy('requestReset').and.returnValue(of(void 0));
    await TestBed.configureTestingModule({
      imports: [
        ForgotPasswordComponent,
        NoopAnimationsModule,
        TranslateModule.forRoot({
          loader: { provide: TranslateLoader, useClass: TranslateFakeLoader },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: PasswordResetService, useValue: { getContact, requestReset } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function submit(email: string) {
    const input = fixture.nativeElement.querySelector(
      'input',
    ) as HTMLInputElement;
    input.value = email;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('T22: content is wrapped in the shared auth page container and card', async () => {
    await create();
    const page = fixture.nativeElement.querySelector('.auth-page') as HTMLElement | null;
    expect(page).not.toBeNull();
    expect(page!.querySelector(':scope > .auth-panel')).not.toBeNull();
  });

  it('G-09: auth panel uses the landing page padding, smaller on narrow viewports', async () => {
    await create();
    const panel = fixture.nativeElement.querySelector('.auth-panel') as HTMLElement;
    const narrow = window.matchMedia('(max-width: 1023px)').matches;
    const style = getComputedStyle(panel);
    expect(style.borderTopLeftRadius).toBe('20px');
    expect(style.paddingTop).withContext(`narrow=${narrow}, width=${window.innerWidth}`).toBe(narrow ? '20px' : '32px');
    expect(style.paddingLeft).toBe(narrow ? '16px' : '32px');
  });

  it('AC-02: shows contact address and messenger group in one sentence', async () => {
    await create('admin@example.test');
    expect(text()).toContain('admin@example.test');
    expect(text()).toContain('passwordReset.forgot.contact');
    expect(text()).not.toContain('passwordReset.forgot.messengerHint');
  });

  it('AC-02: shows only messenger hint when no contact is configured', async () => {
    await create(null);
    expect(text()).toContain('passwordReset.forgot.messengerHint');
    expect(fixture.nativeElement.querySelector('.forgot-contact')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('AC-02: load failure still shows the messenger hint', async () => {
    getContact = jasmine.createSpy('getContact').and.returnValue(httpError(500));
    await TestBed.configureTestingModule({
      imports: [
        ForgotPasswordComponent,
        NoopAnimationsModule,
        TranslateModule.forRoot({
          loader: { provide: TranslateLoader, useClass: TranslateFakeLoader },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: PasswordResetService, useValue: { getContact, requestReset: jasmine.createSpy() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('passwordReset.forgot.messengerHint');
  });

  it('AC-04: empty or invalid email sends no request', async () => {
    await create();
    submit('');
    expect(requestReset).not.toHaveBeenCalled();
    expect(text()).toContain('passwordReset.reasons.email_invalid');
    submit('abc');
    expect(requestReset).not.toHaveBeenCalled();
    expect(text()).toContain('passwordReset.reasons.email_invalid');
  });

  it('AC-04: 400 shows the email-invalid reason', async () => {
    await create();
    requestReset.and.returnValue(
      httpError(400, {
        code: 'password_reset.validation_failed',
        details: { fields: [{ field: 'email', reason: 'email_invalid' }] },
      }),
    );
    submit('a@b.de');
    expect(text()).toContain('passwordReset.reasons.email_invalid');
  });

  it('AC-01: sends email unchanged and shows confirmation on 204, hiding the form', async () => {
    await create();
    submit('User@Example.test');
    expect(requestReset).toHaveBeenCalledOnceWith('User@Example.test');
    expect(text()).toContain('passwordReset.forgot.success');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('AC-06: a repeated request shows the same confirmation', async () => {
    await create();
    submit('user@example.test');
    expect(text()).toContain('passwordReset.forgot.success');
    const firstText = text();

    fixture.destroy();
    fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    submit('user@example.test');

    expect(requestReset).toHaveBeenCalledTimes(2);
    expect(text()).toContain('passwordReset.forgot.success');
    expect(text()).toBe(firstText);
  });

  it('double click while submitting sends one request and disables the button', async () => {
    await create();
    requestReset.and.returnValue(new Subject<void>());
    submit('user@example.test');
    submit('user@example.test');
    expect(requestReset).toHaveBeenCalledTimes(1);
    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBeTrue();
  });

  it('AC-03: 404 shows no-account message and registration link', async () => {
    await create();
    requestReset.and.returnValue(
      httpError(404, { code: 'password_reset.account_not_found' }),
    );
    submit('none@example.test');
    expect(text()).toContain('passwordReset.errors.account_not_found');
    expect(text()).toContain('passwordReset.forgot.register');
    expect(fixture.nativeElement.querySelector('a[href="/?mode=register"]')).not.toBeNull();
  });

  it('AC-03: register link points to registration mode', async () => {
    await create();
    requestReset.and.returnValue(
      httpError(404, { code: 'password_reset.account_not_found' }),
    );
    submit('none@example.test');
    const links = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .filter((d) =>
        (d.nativeElement as HTMLElement).textContent?.includes(
          'passwordReset.forgot.register',
        ),
      );
    expect(links.length).toBe(1);
    const href = (links[0].nativeElement as HTMLAnchorElement).getAttribute('href');
    expect(href).toContain('mode=register');
  });

  it('AC-01/AC-02: confirmation state still shows contact sentence and address', async () => {
    await create('admin@example.test');
    submit('user@example.test');
    expect(text()).toContain('passwordReset.forgot.success');
    expect(text()).toContain('admin@example.test');
    expect(text()).toContain('passwordReset.forgot.contact');
    expect(text()).not.toContain('passwordReset.forgot.messengerHint');
  });

  it('AC-02: initial state renders the contact label as visible text', async () => {
    await create('admin@example.test');
    const el = fixture.nativeElement.querySelector('.forgot-contact') as HTMLElement;
    expect(el.textContent).toContain('passwordReset.forgot.contact');
  });

  it('AC-02: confirmation state without contact shows only the messenger hint', async () => {
    await create(null);
    submit('user@example.test');
    expect(text()).toContain('passwordReset.forgot.success');
    expect(text()).toContain('passwordReset.forgot.messengerHint');
    expect(fixture.nativeElement.querySelector('.forgot-contact')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it('AC-05: 409 asks to contact the admin directly', async () => {
    await create();
    requestReset.and.returnValue(
      httpError(409, { code: 'password_reset.account_ambiguous' }),
    );
    submit('dup@example.test');
    expect(text()).toContain('passwordReset.errors.account_ambiguous');
  });

  it('offers a back-to-login link', async () => {
    await create();
    expect(text()).toContain('passwordReset.forgot.backToLogin');
  });
});
