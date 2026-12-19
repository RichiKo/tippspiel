import { Component, computed, input } from '@angular/core';

/** Score 0–4: one point each for length >= 8, an uppercase letter, a digit and a special character. */
export function passwordStrength(value: string): number {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value)) score += 1;
  if (/[0-9]/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
}

@Component({
  selector: 'ts-password-strength-meter',
  templateUrl: './password-strength-meter.component.html',
  styleUrl: './password-strength-meter.component.scss',
})
export class PasswordStrengthMeterComponent {
  readonly password = input<string | null>('');
  protected readonly score = computed(() => passwordStrength(this.password() ?? ''));
  protected readonly segments = [1, 2, 3, 4];
}
