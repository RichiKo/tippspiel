import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import {
  TranslateFakeLoader,
  TranslateLoader,
  TranslateModule,
} from '@ngx-translate/core';
import { of } from 'rxjs';
import { AuthLandingComponent } from './auth-landing.component';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';

@Component({ selector: 'ts-login', standalone: true, template: '' })
class LoginStub {}
@Component({ selector: 'ts-register', standalone: true, template: '' })
class RegisterStub {}

describe('AuthLandingComponent', () => {
  let fixture: ComponentFixture<AuthLandingComponent>;

  async function create(params: Record<string, string>) {
    const qp = convertToParamMap(params);
    await TestBed.configureTestingModule({
      imports: [
        AuthLandingComponent,
        TranslateModule.forRoot({
          loader: { provide: TranslateLoader, useClass: TranslateFakeLoader },
        }),
      ],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: of(qp), snapshot: { queryParamMap: qp } },
        },
      ],
    })
      .overrideComponent(AuthLandingComponent, {
        remove: { imports: [LoginComponent, RegisterComponent] },
        add: { imports: [LoginStub, RegisterStub] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(AuthLandingComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const q = (sel: string) => fixture.nativeElement.querySelector(sel);

  it('AC-03: mode=register shows the registration form', async () => {
    await create({ mode: 'register' });
    expect(q('ts-register')).not.toBeNull();
    expect(q('ts-login')).toBeNull();
    expect(q('a[href="/datenschutz"]')).not.toBeNull();
    expect(q('a[href="/kontakt"]')).not.toBeNull();
  });

  it('without mode param the login is shown', async () => {
    await create({});
    expect(q('ts-login')).not.toBeNull();
    expect(q('ts-register')).toBeNull();
    expect(q('a[href="/datenschutz"]')).not.toBeNull();
    expect(q('a[href="/kontakt"]')).not.toBeNull();
  });
});
