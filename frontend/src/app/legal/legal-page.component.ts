import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [RouterLink, TranslateModule],
  template: `
    <main class="legal-page">
      <nav class="legal-navigation">
        <a routerLink="/">{{ 'common.back' | translate }}</a>
      </nav>

      <article lang="uk">
        <h1>{{ (isPrivacy ? 'legal.privacy.title' : 'legal.contact.title') | translate }}</h1>
        <section>
          <h2>{{ 'legal.contact.responsible' | translate }}</h2>
          <p>Richard Kolyadko</p>
          <a [href]="'mailto:' + contactEmail">{{ contactEmail }}</a>
        </section>
        @if (isPrivacy) {
          @for (section of privacySections; track section) {
            <section>
              <h2>{{ 'legal.privacy.' + section + '.title' | translate }}</h2>
              <p>{{ 'legal.privacy.' + section + '.text' | translate }}</p>
            </section>
          }
        } @else {
          <section><p>{{ 'legal.contact.description' | translate }}</p></section>
        }
        <nav class="legal-navigation legal-navigation--footer">
          @if (isPrivacy) {
            <a routerLink="/kontakt">{{ 'legal.contact.title' | translate }}</a>
          } @else {
            <a routerLink="/datenschutz">{{ 'legal.privacy.title' | translate }}</a>
          }
        </nav>
      </article>
    </main>
  `,
  styles: `
    .legal-page {
      max-width: 780px;
      margin: 0 auto;
      padding: 20px max(16px, var(--ts-safe-area-inline));
    }

    article {
      padding: clamp(18px, 4vw, 32px);
      background: var(--ts-surface);
      border: 1px solid var(--ts-border);
      border-radius: 16px;
      overflow-wrap: anywhere;
    }

    section { margin-top: 24px; }
    h2 { font-size: 1.15rem; margin-bottom: 8px; }
    p { line-height: 1.65; white-space: pre-line; }
    a { color: var(--ts-primary-800); }

    .legal-navigation {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 18px;
    }

    .legal-navigation--footer { margin: 28px 0 0; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalPageComponent {
  private readonly route = inject(ActivatedRoute);
  readonly contactEmail = 'richi-86@gmx.de';
  readonly isPrivacy = this.route.snapshot.data['legalPage'] === 'privacy';
  readonly privacySections = [
    'purpose', 'hosting', 'account', 'visibility', 'storage', 'notifications',
    'retention', 'rights',
  ];
}
