import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { ResetRequestsAdminComponent } from './reset-requests-admin.component';
import { PasswordResetService } from '../../services/password-reset.service';
import { PasswordResetRequest } from '../../types/password-reset.types';

const T = {
  passwordReset: {
    admin: {
      empty: 'Keine offenen Anfragen.',
      linkValidUntil: 'Link erzeugt, gueltig bis {{expiresAt}}',
      notLinkable: 'Kein neuer Link moeglich, bis erneut angefragt wird.',
      forbidden: 'Dir fehlt die Berechtigung fuer diese Seite.',
      loginRequired: 'Bitte melde dich an.',
    },
    errors: { generic: 'Etwas ist schiefgelaufen. Bitte versuche es erneut.' },
  },
};

function req(over: Partial<PasswordResetRequest>): PasswordResetRequest {
  return {
    userId: 1,
    username: 'alice',
    email: 'alice@example.com',
    lastRequestedAt: '2026-12-10T10:00:00.000Z',
    linkExpiresAt: null,
    linkable: true,
    ...over,
  };
}

describe('ResetRequestsAdminComponent', () => {
  let fixture: ComponentFixture<ResetRequestsAdminComponent>;
  let listRequests: jasmine.Spy;

  async function setup(result: unknown): Promise<HTMLElement> {
    listRequests = jasmine
      .createSpy('listRequests')
      .and.returnValue(result);
    await TestBed.configureTestingModule({
      imports: [ResetRequestsAdminComponent, TranslateModule.forRoot()],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: PasswordResetService, useValue: { listRequests } },
      ],
    }).compileComponents();
    const ts = TestBed.inject(TranslateService);
    ts.setTranslation('de', T);
    ts.use('de');
    fixture = TestBed.createComponent(ResetRequestsAdminComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const httpError = (status: number) =>
    throwError(() => new HttpErrorResponse({ status }));

  it('AC-07: lists username, email and time in backend order', async () => {
    const el = await setup(
      of([
        req({ userId: 2, username: 'zoe', email: 'zoe@example.com' }),
        req({ userId: 1, username: 'alice', email: 'alice@example.com' }),
      ]),
    );
    const text = el.textContent ?? '';
    expect(text).toContain('zoe');
    expect(text).toContain('zoe@example.com');
    expect(text).toContain('alice@example.com');
    expect(text.indexOf('zoe')).toBeLessThan(text.indexOf('alice'));
    expect(text).toMatch(/2026|10\.12\.|12\/10/);
  });

  it('AC-07: valid link shows "Link erzeugt, gueltig bis"', async () => {
    const el = await setup(
      of([req({ linkExpiresAt: '2026-12-20T10:00:00.000Z' })]),
    );
    expect(el.textContent).toContain('Link erzeugt, gueltig bis');
    expect(el.textContent).not.toContain('Kein neuer Link moeglich');
  });

  it('AC-07: not linkable with valid link shows both texts', async () => {
    const el = await setup(
      of([
        req({
          linkExpiresAt: '2026-12-20T10:00:00.000Z',
          linkable: false,
        }),
      ]),
    );
    expect(el.textContent).toContain('Link erzeugt, gueltig bis');
    expect(el.textContent).toContain('Kein neuer Link moeglich');
  });

  it('AC-07: no link and linkable shows no status badge', async () => {
    const el = await setup(of([req({})]));
    expect(el.textContent).toContain('alice');
    expect(el.textContent).not.toContain('Link erzeugt');
    expect(el.textContent).not.toContain('Kein neuer Link moeglich');
  });

  it('AC-07: empty list shows empty state and no table', async () => {
    const el = await setup(of([]));
    expect(el.textContent).toContain('Keine offenen Anfragen.');
    expect(el.querySelector('table')).toBeNull();
  });

  it('AC-08: 401 shows login hint with login link, no requests', async () => {
    const el = await setup(httpError(401));
    expect(el.textContent).toContain('Bitte melde dich an.');
    expect(el.querySelector('a[href*="login"]')).not.toBeNull();
    expect(el.querySelector('table')).toBeNull();
    expect(el.textContent).not.toContain('Keine offenen Anfragen.');
  });

  it('AC-08: 403 shows forbidden hint, no requests', async () => {
    const el = await setup(httpError(403));
    expect(el.textContent).toContain('Dir fehlt die Berechtigung');
    expect(el.querySelector('table')).toBeNull();
    expect(el.textContent).not.toContain('Keine offenen Anfragen.');
  });

  it('load error shows generic message and reload retries', async () => {
    const el = await setup(httpError(500));
    expect(el.textContent).toContain('Etwas ist schiefgelaufen');
    listRequests.and.returnValue(of([req({})]));
    fixture.componentInstance.reload();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(listRequests).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('alice');
  });
});
