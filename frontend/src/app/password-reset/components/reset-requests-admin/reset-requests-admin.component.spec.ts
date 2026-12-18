import { Clipboard } from '@angular/cdk/clipboard';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subject, of, throwError } from 'rxjs';
import { ResetRequestsAdminComponent } from './reset-requests-admin.component';
import { PersistingService } from '../../../auth/services/persisisting.service';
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
  let clear: jasmine.Spy;
  let navigate: jasmine.Spy;

  async function setup(result: unknown): Promise<HTMLElement> {
    clear = jasmine.createSpy('clear');
    listRequests = jasmine
      .createSpy('listRequests')
      .and.returnValue(result);
    await TestBed.configureTestingModule({
      imports: [ResetRequestsAdminComponent, TranslateModule.forRoot()],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: PasswordResetService, useValue: { listRequests } },
        { provide: PersistingService, useValue: { clear } },
      ],
    }).compileComponents();
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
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

  it('G-09: page padding shrinks on mobile like ranking / bonus-overview', async () => {
    const el = await setup(of([req({})]));
    const view = el.querySelector('section.reset-requests-view') as HTMLElement;
    const w = window.innerWidth;
    const expected = window.matchMedia('(max-width: 430px)').matches
      ? '12px'
      : window.matchMedia('(max-width: 767px)').matches
        ? '16px'
        : '24px';
    expect(getComputedStyle(view).paddingTop).withContext(`width=${w}`).toBe(expected);
  });

  it('F-15: page is wrapped in reset-requests-view and the table scrolls horizontally', async () => {
    const el = await setup(of([req({})]));
    expect(el.querySelector('section.reset-requests-view')).not.toBeNull();
    const wrap = el.querySelector('.reset-requests-table-wrap') as HTMLElement;
    expect(wrap).not.toBeNull();
    expect(wrap.querySelector('table.requests')).not.toBeNull();
    expect(getComputedStyle(wrap).overflowX).toBe('auto');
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

  it('AC-08: 401 on load clears the session and navigates to /, no requests', async () => {
    const el = await setup(httpError(401));
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(el.querySelector('a[href*="login"]')).toBeNull();
    expect(el.querySelector('table')).toBeNull();
    expect(el.textContent).not.toContain('Keine offenen Anfragen.');
  });

  it('AC-08: 403 shows forbidden hint, no requests', async () => {
    const el = await setup(httpError(403));
    expect(el.textContent).toContain('Dir fehlt die Berechtigung');
    expect(clear).not.toHaveBeenCalled();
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
  it('G-10: retry is a ui-button (secondary, sm) and reloads on click', async () => {
    const el = await setup(httpError(500));
    const host = el.querySelector<HTMLElement>('[data-testid="retry"]');
    expect(host).withContext('retry button').not.toBeNull();
    expect(host!.tagName.toLowerCase()).toBe('ui-button');
    const btn = host!.querySelector('button')!;
    expect(btn.classList).toContain('ui-button--secondary');
    expect(btn.classList).toContain('ui-button--sm');
    listRequests.and.returnValue(of([req({})]));
    btn.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(listRequests).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('alice');
  });
});

describe('ResetRequestsAdminComponent actions (T13)', () => {
  let fixture: ComponentFixture<ResetRequestsAdminComponent>;
  let el: HTMLElement;
  let listRequests: jasmine.Spy;
  let createLink: jasmine.Spy;
  let discard: jasmine.Spy;
  let copy: jasmine.Spy;
  let clear: jasmine.Spy;
  let navigate: jasmine.Spy;

  const TT = {
    passwordReset: {
      admin: {
        ...T.passwordReset.admin,
        createLink: 'Link erzeugen',
        copy: 'Kopieren',
        copied: 'kopiert',
        shownOnce: 'wird nur einmal angezeigt',
        discard: 'Verwerfen',
        notLinkableExplain: 'Reset-Link nur moeglich nach Anfrage der letzten 7 Tage',
        notOpenHint: 'Anfrage ist nicht mehr offen',
        copyFailed: 'Bitte manuell kopieren',
      },
      errors: T.passwordReset.errors,
    },
    common: { cancel: 'Abbrechen', delete: 'Loeschen' },
  };

  async function setup(
    requests: PasswordResetRequest[],
    opts: { createLink?: unknown; discard?: unknown; copyOk?: boolean } = {},
  ): Promise<void> {
    listRequests = jasmine.createSpy('listRequests').and.returnValue(of(requests));
    createLink = jasmine
      .createSpy('createLink')
      .and.returnValue(
        opts.createLink ??
          of({ token: 'tok123', expiresAt: '2026-12-18T16:00:00.000Z' }),
      );
    discard = jasmine
      .createSpy('discard')
      .and.returnValue(opts.discard ?? of(undefined));
    clear = jasmine.createSpy('clear');
    copy = jasmine.createSpy('copy').and.returnValue(opts.copyOk ?? true);
    await TestBed.configureTestingModule({
      imports: [ResetRequestsAdminComponent, TranslateModule.forRoot()],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        {
          provide: PasswordResetService,
          useValue: { listRequests, createLink, discard },
        },
        { provide: Clipboard, useValue: { copy } },
        { provide: PersistingService, useValue: { clear } },
      ],
    }).compileComponents();
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const ts = TestBed.inject(TranslateService);
    ts.setTranslation('de', TT);
    ts.use('de');
    fixture = TestBed.createComponent(ResetRequestsAdminComponent);
    el = fixture.nativeElement as HTMLElement;
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const q = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const click = async (id: string) => {
    const host = q(id)!;
    (host.querySelector('button') ?? host).click();
    await settle();
  };
  const conflict = (code: string) =>
    throwError(
      () =>
        new HttpErrorResponse({
          status: 409,
          error: { code: `password_reset.${code}` },
        }),
    );

  it('AC-09: creates link, shows origin/reset-password#token, expiry, once-hint', async () => {
    await setup([req({})]);
    await click('create-link-1');
    expect(createLink).toHaveBeenCalledOnceWith(1);
    const panel = q('link-panel')!;
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain(
      `${window.location.origin}/reset-password#tok123`,
    );
    expect(panel.textContent).toContain('wird nur einmal angezeigt');
    expect(panel.textContent).toMatch(/2026|18\.12\.|12\/18/);
    expect(listRequests).toHaveBeenCalledTimes(2);
  });

  it('AC-09: copy button copies the full link and confirms', async () => {
    await setup([req({})]);
    await click('create-link-1');
    await click('copy-link');
    expect(copy).toHaveBeenCalledWith(
      `${window.location.origin}/reset-password#tok123`,
    );
    expect(el.textContent).toContain('kopiert');
  });

  it('copy failure keeps link visible and hints manual copy', async () => {
    await setup([req({})], { copyOk: false });
    await click('create-link-1');
    await click('copy-link');
    expect(q('link-panel')!.textContent).toContain('reset-password#tok123');
    expect(el.textContent).toContain('Bitte manuell kopieren');
  });

  it('closing the panel removes the token from the DOM', async () => {
    await setup([req({})]);
    await click('create-link-1');
    await click('close-link');
    expect(q('link-panel')).toBeNull();
    expect(el.textContent).not.toContain('tok123');
  });

  it('AC-09: not linkable disables create button, no request', async () => {
    await setup([req({ linkable: false })]);
    const host = q('create-link-1')!;
    const btn = host.querySelector('button') ?? host;
    expect(
      (btn as HTMLButtonElement).disabled ||
        host.hasAttribute('disabled') ||
        host.getAttribute('aria-disabled') === 'true',
    ).toBeTrue();
    btn.click();
    await settle();
    expect(createLink).not.toHaveBeenCalled();
  });

  it('AC-11: second create replaces the previous link', async () => {
    await setup([req({ linkExpiresAt: '2026-12-18T12:00:00.000Z' })]);
    await click('create-link-1');
    createLink.and.returnValue(
      of({ token: 'tok456', expiresAt: '2026-12-18T17:00:00.000Z' }),
    );
    await click('create-link-1');
    const panels = el.querySelectorAll('[data-testid="link-panel"]');
    expect(panels.length).toBe(1);
    expect(panels[0].textContent).toContain('reset-password#tok456');
    expect(el.textContent).not.toContain('tok123');
  });

  it('AC-10: 409 request_not_linkable explains, reloads, shows no link', async () => {
    await setup([req({})], { createLink: conflict('request_not_linkable') });
    await click('create-link-1');
    expect(el.textContent).toContain('Reset-Link nur moeglich nach Anfrage der letzten 7 Tage');
    expect(q('link-panel')).toBeNull();
    expect(listRequests).toHaveBeenCalledTimes(2);
  });

  it('401/403 on create shows hint and no link', async () => {
    await setup([req({})], {
      createLink: throwError(() => new HttpErrorResponse({ status: 403 })),
    });
    await click('create-link-1');
    expect(el.textContent).toContain('Dir fehlt die Berechtigung');
    expect(q('link-panel')).toBeNull();
  });

  it('AC-08: 401 on create link clears the session and navigates to /', async () => {
    await setup([req({})], {
      createLink: throwError(() => new HttpErrorResponse({ status: 401 })),
    });
    await click('create-link-1');
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(q('link-panel')).toBeNull();
  });

  it('AC-08: 401 on discard clears the session and navigates to /', async () => {
    await setup([req({})], {
      discard: throwError(() => new HttpErrorResponse({ status: 401 })),
    });
    await click('discard-1');
    const confirmBtn = el.querySelector<HTMLElement>(
      'app-confirmation-dialog .cd-actions ui-button[variant="danger"]',
    )!;
    (confirmBtn.querySelector('button') ?? confirmBtn).click();
    await settle();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('AC-08: 403 on create does not log out', async () => {
    await setup([req({})], {
      createLink: throwError(() => new HttpErrorResponse({ status: 403 })),
    });
    await click('create-link-1');
    expect(clear).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('AC-12: discard asks for confirmation, confirm removes the row', async () => {
    await setup([req({}), req({ userId: 2, username: 'bob', email: 'b@x.de' })]);
    await click('discard-1');
    expect(discard).not.toHaveBeenCalled();
    expect(el.querySelector('app-confirmation-dialog [role="dialog"]')).not.toBeNull();
    listRequests.and.returnValue(of([req({ userId: 2, username: 'bob', email: 'b@x.de' })]));
    const confirmBtn = el.querySelector<HTMLElement>(
      'app-confirmation-dialog .cd-actions ui-button[variant="danger"]',
    )!;
    (confirmBtn.querySelector('button') ?? confirmBtn).click();
    await settle();
    expect(discard).toHaveBeenCalledOnceWith(1);
    expect(el.textContent).not.toContain('alice');
    expect(el.textContent).toContain('bob');
  });

  it('AC-12: cancelled discard sends no request', async () => {
    await setup([req({})]);
    await click('discard-1');
    const cancelBtn = el.querySelector<HTMLElement>(
      'app-confirmation-dialog .cd-actions ui-button[variant="secondary"]',
    )!;
    (cancelBtn.querySelector('button') ?? cancelBtn).click();
    await settle();
    expect(discard).not.toHaveBeenCalled();
    expect(el.textContent).toContain('alice');
  });

  it('AC-12: 409 request_not_open shows hint and reloads', async () => {
    await setup([req({})], { discard: conflict('request_not_open') });
    await click('discard-1');
    const confirmBtn = el.querySelector<HTMLElement>(
      'app-confirmation-dialog .cd-actions ui-button[variant="danger"]',
    )!;
    (confirmBtn.querySelector('button') ?? confirmBtn).click();
    await settle();
    expect(el.textContent).toContain('Anfrage ist nicht mehr offen');
    expect(listRequests).toHaveBeenCalledTimes(2);
  });

  it('AC-10: explanation stays visible when the reload after 409 returns an empty list', async () => {
    await setup([req({})], { createLink: conflict('request_not_linkable') });
    listRequests.and.returnValue(of([]));
    await click('create-link-1');
    expect(el.textContent).toContain('Keine offenen Anfragen.');
    expect(el.textContent).toContain('Reset-Link nur moeglich nach Anfrage der letzten 7 Tage');
  });

  it('AC-12: not-open hint stays visible when the reload returns an empty list', async () => {
    await setup([req({})], { discard: conflict('request_not_open') });
    listRequests.and.returnValue(of([]));
    await click('discard-1');
    const confirmBtn = el.querySelector<HTMLElement>(
      'app-confirmation-dialog .cd-actions ui-button[variant="danger"]',
    )!;
    (confirmBtn.querySelector('button') ?? confirmBtn).click();
    await settle();
    expect(el.textContent).toContain('Anfrage ist nicht mehr offen');
    expect(el.textContent).toContain('Keine offenen Anfragen.');
  });

  it('AC-09: new link stays visible when the reload after creation fails', async () => {
    await setup([req({})]);
    listRequests.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    await click('create-link-1');
    expect(q('link-panel')!.textContent).toContain('reset-password#tok123');
  });

  describe('busy (T24, G-08: all rows locked while an action runs)', () => {
    const rows = [req({}), req({ userId: 2, username: 'bob', email: 'b@x.de' })];
    const isDisabled = (id: string) => {
      const host = q(id)!;
      const btn = (host.querySelector('button') ?? host) as HTMLButtonElement;
      return btn.disabled || host.hasAttribute('disabled');
    };
    const isLoading = (id: string) =>
      q(id)!.querySelector('button')?.getAttribute('aria-busy') === 'true';

    it('AC-11: double click on create link sends one request and locks all rows', async () => {
      const pending = new Subject<{ token: string; expiresAt: string }>();
      await setup(rows, { createLink: pending });
      await click('create-link-1');
      await click('create-link-1');
      expect(createLink).toHaveBeenCalledTimes(1);
      expect(isDisabled('create-link-1')).toBeTrue();
      expect(isDisabled('discard-1')).toBeTrue();
      expect(isDisabled('create-link-2')).toBeTrue();
      expect(isDisabled('discard-2')).toBeTrue();
    });

    it('G-08: only the clicked button shows the loading state', async () => {
      const pending = new Subject<{ token: string; expiresAt: string }>();
      await setup(rows, { createLink: pending });
      await click('create-link-1');
      expect(isLoading('create-link-1')).toBeTrue();
      expect(isLoading('discard-1')).toBeFalse();
      expect(isLoading('create-link-2')).toBeFalse();
    });

    it('G-08: the discard dialog does not open while another action runs', async () => {
      const pending = new Subject<{ token: string; expiresAt: string }>();
      await setup(rows, { createLink: pending });
      await click('create-link-1');
      const cmp = fixture.componentInstance;
      cmp.askDiscard(rows[1]);
      await settle();
      expect(cmp.discardTarget()).toBeNull();
      expect(discard).not.toHaveBeenCalled();
    });

    it('G-08: a click on another row while busy sends no request', async () => {
      const pending = new Subject<{ token: string; expiresAt: string }>();
      await setup(rows, { createLink: pending });
      await click('create-link-1');
      fixture.componentInstance.createLink(2);
      await settle();
      expect(createLink).toHaveBeenCalledTimes(1);
      expect(isDisabled('create-link-2')).toBeTrue();
    });

    it('AC-11: double confirm of discard sends one request', async () => {
      const pending = new Subject<void>();
      await setup(rows, { discard: pending });
      const cmp = fixture.componentInstance;
      cmp.askDiscard(rows[0]);
      cmp.confirmDiscard();
      cmp.askDiscard(rows[0]);
      cmp.confirmDiscard();
      await settle();
      expect(discard).toHaveBeenCalledTimes(1);
      expect(isDisabled('create-link-1')).toBeTrue();
      expect(isDisabled('discard-1')).toBeTrue();
      expect(isDisabled('discard-2')).toBeTrue();
      expect(isLoading('discard-1')).toBeTrue();
    });

    it('re-enables the row after a successful create', async () => {
      const pending = new Subject<{ token: string; expiresAt: string }>();
      await setup(rows, { createLink: pending });
      await click('create-link-1');
      pending.next({ token: 't', expiresAt: '2026-12-18T16:00:00.000Z' });
      pending.complete();
      await settle();
      expect(isDisabled('create-link-1')).toBeFalse();
      expect(isDisabled('discard-1')).toBeFalse();
      expect(isDisabled('create-link-2')).toBeFalse();
      expect(isDisabled('discard-2')).toBeFalse();
    });

    it('re-enables the row after a failed create', async () => {
      const pending = new Subject<{ token: string; expiresAt: string }>();
      await setup(rows, { createLink: pending });
      await click('create-link-1');
      pending.error(new HttpErrorResponse({ status: 500 }));
      await settle();
      expect(isDisabled('create-link-1')).toBeFalse();
      expect(isDisabled('discard-1')).toBeFalse();
    });

    it('re-enables the row after a failed discard', async () => {
      const pending = new Subject<void>();
      await setup(rows, { discard: pending });
      const cmp = fixture.componentInstance;
      cmp.askDiscard(rows[0]);
      cmp.confirmDiscard();
      pending.error(new HttpErrorResponse({ status: 500 }));
      await settle();
      expect(isDisabled('create-link-1')).toBeFalse();
      expect(isDisabled('discard-1')).toBeFalse();
    });
  });
});
