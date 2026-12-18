import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import {
  TranslateFakeLoader,
  TranslateLoader,
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import { firstValueFrom, of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { PersistingService } from '../../services/persisisting.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;

  const navigateSpy = jasmine.createSpy('navigate');
  const navigateByUrlSpy = jasmine.createSpy('navigateByUrl').and.resolveTo(true);
  let queryParams = convertToParamMap({});
  const saveSpy = jasmine.createSpy('save');
  const loginSpy = jasmine
    .createSpy('login')
    .and.returnValue(of({ user: { id: 1, token: 'abc' } }));

  beforeEach(async () => {
    queryParams = convertToParamMap({});
    await TestBed.configureTestingModule({
      imports: [
        LoginComponent,
        NoopAnimationsModule,
        TranslateModule.forRoot({
          loader: {
            provide: TranslateLoader,
            useClass: TranslateFakeLoader,
          },
        }),
      ],
      providers: [
        { provide: AuthService, useValue: { login: loginSpy } },
        { provide: PersistingService, useValue: { save: saveSpy } },
        { provide: Router, useValue: { navigate: navigateSpy, navigateByUrl: navigateByUrlSpy } },
        { provide: ActivatedRoute, useValue: { snapshot: { get queryParamMap() { return queryParams; } } } },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setDefaultLang('de');
    translate.setTranslation(
      'uk',
      {
        auth: {
          login: {
            submit: 'Увійти',
            emailInvalid: 'Некоректний формат електронної пошти.',
            errors: {
              invalidCredentials: 'Неправильна електронна пошта або пароль.',
              general: 'Зараз неможливо увійти. Спробуйте пізніше.',
            },
          },
        },
      },
      true,
    );
    await firstValueFrom(translate.use('uk'));

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('returns to the notification tour after login', async () => {
    queryParams = convertToParamMap({ returnUrl: '/championship/cup-1?roundId=tour-1' });
    loginSpy.and.returnValue(of({ user: { id: 1, token: 'abc' } }));
    component.form.setValue({ email: 'user@test.invalid', password: 'secret1' });
    component.onLogin();
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/championship/cup-1?roundId=tour-1');
    await navigateByUrlSpy.calls.mostRecent().returnValue;
  });

  it('links to the forgot-password page', () => {
    const link = fixture.nativeElement.querySelector(
      'a[href="/forgot-password"]',
    ) as HTMLAnchorElement | null;

    expect(link).not.toBeNull();
    expect(link?.textContent).toContain('auth.login.forgotPassword');
  });

  it('renders translated submit label', () => {
    const submitButton = fixture.nativeElement.querySelector(
      '.auth-submit',
    ) as HTMLButtonElement;

    expect(submitButton.textContent).toContain('Увійти');
  });

  it('maps 401 response to translated auth error message', () => {
    loginSpy.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
          }),
      ),
    );

    component.form.setValue({ email: 'a@b.de', password: 'secret1' });
    component.onLogin();

    expect(component.authError).toBe(
      'Неправильна електронна пошта або пароль.',
    );
  });

  it('maps 422 response to translated auth error message', () => {
    loginSpy.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
          }),
      ),
    );

    component.form.setValue({ email: 'missing@user.de', password: 'secret1' });
    component.onLogin();

    expect(component.authError).toBe(
      'Неправильна електронна пошта або пароль.',
    );
  });

  it('maps 400 email validation response to translated email format error', () => {
    loginSpy.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              message: ['email must be an email'],
              error: 'Bad Request',
              statusCode: 400,
            },
          }),
      ),
    );

    component.form.setValue({ email: 'missing@user.de', password: 'secret1' });
    component.onLogin();

    expect(component.authError).toBe('Некоректний формат електронної пошти.');
  });
});
