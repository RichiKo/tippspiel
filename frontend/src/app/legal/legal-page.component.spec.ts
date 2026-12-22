import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { routes } from '../app.routes';
import { LegalPageComponent } from './legal-page.component';

describe('Legal pages', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideRouter(routes)],
    }).compileComponents();
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('uk', {
      legal: { privacy: { title: 'Політика конфіденційності' }, contact: { title: 'Контакт' } },
    });
    translate.setTranslation('de', {
      legal: { privacy: { title: 'Datenschutzerklärung' }, contact: { title: 'Kontakt' } },
    });
    translate.setDefaultLang('uk');
    await firstValueFrom(translate.use('uk'));
    harness = await RouterTestingHarness.create();
  });

  it('opens the privacy page in Ukrainian without a language switch', async () => {
    await harness.navigateByUrl('/datenschutz', LegalPageComponent);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim())
      .toBe('Політика конфіденційності');
    expect(harness.routeNativeElement?.querySelectorAll('article section').length).toBe(9);
    expect(harness.routeNativeElement?.querySelector('article')?.getAttribute('lang')).toBe('uk');
    expect(harness.routeNativeElement?.querySelector('button[lang="de"]')).toBeNull();
    expect(TestBed.inject(TranslateService).currentLang).toBe('uk');
  });

  it('opens the contact page without authentication and links to the privacy page', async () => {
    const component = await harness.navigateByUrl('/kontakt', LegalPageComponent);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Контакт');
    expect(harness.routeNativeElement?.querySelector('a[href^="mailto:"]')?.getAttribute('href'))
      .toBe(`mailto:${component.contactEmail}`);
    expect(harness.routeNativeElement?.querySelector('a[href="/datenschutz"]')).toBeTruthy();
  });
});
