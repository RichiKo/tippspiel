import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  TranslateFakeLoader,
  TranslateLoader,
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { PersistingService } from '../../../auth/services/persisisting.service';
import { HeaderComponent } from './header.component';
import { PushClientService } from '../../../notifications/push-client.service';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;

  const navigateSpy = jasmine.createSpy('navigate');
  const clearSpy = jasmine.createSpy('clear');

  const persistingServiceMock = {
    currentUser: signal({
      id: 1,
      username: 'Admin',
      email: 'admin@test.com',
      role: 'admin',
      image: null,
      token: 'token',
    }),
    clear: clearSpy,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HeaderComponent,
        TranslateModule.forRoot({
          loader: {
            provide: TranslateLoader,
            useClass: TranslateFakeLoader,
          },
        }),
      ],
      providers: [
        { provide: Router, useValue: { navigate: navigateSpy } },
        { provide: PersistingService, useValue: persistingServiceMock },
        { provide: PushClientService, useValue: { disable: () => Promise.resolve(true) } },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setDefaultLang('de');
    translate.setTranslation(
      'uk',
      {
        header: {
          brand: 'TippsLiga',
          settings: 'Налаштування',
          logout: 'Вийти',
          menu: {
            open: 'Відкрити меню',
            close: 'Закрити меню',
          },
          logoutDialog: {
            title: 'Вийти',
            message: 'Ви дійсно хочете вийти?',
            confirm: 'Вийти',
            cancel: 'Скасувати',
          },
        },
      },
      true,
    );
    await firstValueFrom(translate.use('uk'));

    fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
  });

  it('renders translated header actions', () => {
    const content = fixture.nativeElement.textContent as string;
    const settingsButton = fixture.nativeElement.querySelector(
      '.settings-btn',
    ) as HTMLButtonElement;
    const logoImage = fixture.nativeElement.querySelector('.logo-mark') as HTMLImageElement;
    const logoHighlight = fixture.nativeElement.querySelector(
      '.logo-text__highlight',
    ) as HTMLElement | null;

    expect(content).toContain('Вийти');
    expect(content).toContain('TippsLiga');
    expect(logoImage).not.toBeNull();
    expect(logoHighlight).not.toBeNull();
    expect(logoHighlight?.textContent?.trim()).toBe('Liga');
    expect(logoImage.getAttribute('src')).toContain('assets/branding/tippsliga-logo-mark.png');
    expect(settingsButton.getAttribute('aria-label')).toBe('Налаштування');
  });

  it('shows the reset-requests entry for admins', () => {
    const entry = fixture.nativeElement.querySelector('[data-testid="reset-requests-link"]');
    expect(entry).not.toBeNull();
  });

  it('navigates to /password-reset from the reset-requests entry', () => {
    const entry = fixture.nativeElement.querySelector(
      '[data-testid="reset-requests-link"]',
    ) as HTMLElement;
    entry.click();
    expect(navigateSpy).toHaveBeenCalledWith(['/password-reset']);
  });

  it('hides the reset-requests entry for non-admins', () => {
    persistingServiceMock.currentUser.update((u) => ({ ...u, role: 'user' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="reset-requests-link"]')).toBeNull();
    persistingServiceMock.currentUser.update((u) => ({ ...u, role: 'admin' }));
  });

  it('uses a different icon for reset-requests than for settings (desktop)', () => {
    const root = fixture.nativeElement as HTMLElement;
    const resetSvg = root.querySelector('[data-testid="reset-requests-link"] svg');
    const settingsSvg = root.querySelector('button.settings-btn:not([data-testid]) svg');
    expect(resetSvg).not.toBeNull();
    expect(settingsSvg).not.toBeNull();
    expect(resetSvg!.innerHTML).not.toBe(settingsSvg!.innerHTML);
  });

  it('renders a distinct icon for reset-requests in the mobile menu', () => {
    const root = fixture.nativeElement as HTMLElement;
    (root.querySelector('.mobile-menu-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    const items = Array.from(root.querySelectorAll('.mobile-menu-item')) as HTMLElement[];
    const reset = items.find((i) => i.textContent?.includes('header.resetRequests'));
    const settings = items.find((i) => i.textContent?.includes('Налаштування'));
    const resetSvg = reset?.querySelector('svg') ?? null;
    const settingsSvg = settings?.querySelector('svg') ?? null;
    expect(resetSvg).not.toBeNull();
    expect(settingsSvg).not.toBeNull();
    expect(resetSvg!.innerHTML).not.toBe(settingsSvg!.innerHTML);
  });
});
