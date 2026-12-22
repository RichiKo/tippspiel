import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type UiLoaderSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'ui-loader',
  standalone: true,
  host: {
    '[class.ui-loader--page]': 'page()',
  },
  template: `
    <span
      class="ui-loader"
      [class.ui-loader--sm]="size() === 'sm'"
      [class.ui-loader--lg]="size() === 'lg'"
      [attr.role]="label() ? 'status' : null"
      [attr.aria-hidden]="label() ? null : 'true'"
    >
      <picture
        class="ui-loader__ball"
        [class.ui-loader__ball--compact]="!label()"
        aria-hidden="true"
      >
        <source
          media="(prefers-reduced-motion: reduce)"
          srcset="assets/branding/football-loader-ball.svg"
        />
        <img
          [src]="label() ? 'assets/branding/football-loader.svg' : 'assets/branding/football-loader-ball.svg'"
          alt=""
        />
      </picture>
      @if (label(); as message) {
        <span class="ui-loader__label">{{ message }}</span>
      }
    </span>
  `,
  styles: `
    :host {
      display: flex;
      justify-content: center;
      min-width: 0;
    }

    :host(.ui-loader--page) {
      position: fixed;
      inset: 0;
      z-index: 900;
      align-items: center;
      padding: 16px;
      pointer-events: none;
    }

    .ui-loader {
      --ball-size: 36px;
      --loader-height: 112px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ts-space-2, 8px);
      text-align: center;
    }

    .ui-loader--sm {
      --ball-size: 20px;
      --loader-height: 64px;
    }

    .ui-loader--lg {
      --ball-size: 76px;
      --loader-height: 232px;
    }

    .ui-loader__ball {
      display: grid;
      place-items: center;
      width: calc(var(--loader-height) * 0.75);
      height: var(--loader-height);
    }

    .ui-loader__ball img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .ui-loader__ball--compact {
      width: var(--ball-size);
      height: var(--ball-size);
      animation: ui-football-spin 1.15s linear infinite;
    }

    .ui-loader__label {
      color: var(--ts-primary-600, #0e7a55);
      font-weight: 600;
      font-size: 0.9rem;
      line-height: 1.4;
    }

    @keyframes ui-football-spin {
      to { transform: rotate(360deg); }
    }

    @media (prefers-reduced-motion: reduce) {
      .ui-loader__ball {
        width: var(--ball-size);
        height: var(--ball-size);
        animation: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiLoaderComponent {
  readonly size = input<UiLoaderSize>('md');
  readonly label = input<string | null>(null);
  readonly page = input(false);
}
