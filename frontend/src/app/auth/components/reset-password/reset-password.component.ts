import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PasswordStrengthMeterComponent } from '../password-strength-meter/password-strength-meter.component';
import { TranslateModule } from '@ngx-translate/core';
import { MaterialModule } from '../../../material.module';
import {
  PasswordResetService,
  toPasswordResetError,
} from '../../../password-reset/services/password-reset.service';
import { ValidationReason } from '../../../password-reset/types/password-reset.types';

type ViewState = 'checking' | 'form' | 'success' | 'invalid' | 'error';

function maxBytes(limit: number) {
  return (control: AbstractControl): ValidationErrors | null => {
    const length = new TextEncoder().encode(control.value ?? '').length;
    return length > limit ? { maxbytes: { max: limit, actual: length } } : null;
  };
}

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('newPassword')?.value;
  const repeat = group.get('newPasswordRepeat')?.value;
  return pw === repeat ? null : { password_mismatch: true };
}

@Component({
  selector: 'ts-reset-password',
  imports: [
    MaterialModule,
    ReactiveFormsModule,
    TranslateModule,
    RouterLink,
    PasswordStrengthMeterComponent,
  ],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss',
})
export class ResetPasswordComponent {
  private readonly service = inject(PasswordResetService);
  private readonly fb = inject(FormBuilder);

  // Token lives only in component state, never in storage, query or log.
  private readonly token: string;

  readonly state = signal<ViewState>('checking');
  readonly isSubmitting = signal(false);
  readonly reasons = signal<ValidationReason[]>([]);
  readonly email = signal('');
  readonly genericError = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      newPassword: [
        '',
        [Validators.required, Validators.minLength(8), maxBytes(72)],
      ],
      newPasswordRepeat: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  constructor() {
    this.token = window.location.hash.replace(/^#/, '');
    history.replaceState(null, '', window.location.pathname);

    if (!this.token) {
      this.state.set('invalid');
      return;
    }
    this.verify();
  }

  retry(): void {
    this.state.set('checking');
    this.verify();
  }

  private verify(): void {
    this.service.verifyLink(this.token).subscribe({
      next: () => this.state.set('form'),
      error: (err: HttpErrorResponse) =>
        this.state.set(err.status === 400 || err.status === 410 ? 'invalid' : 'error'),
    });
  }

  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }
    const clientReasons = this.collectReasons();
    this.reasons.set(clientReasons);
    if (clientReasons.length > 0) {
      this.form.markAllAsTouched();
      return;
    }

    const { newPassword, newPasswordRepeat } = this.form.getRawValue();
    this.genericError.set(false);
    this.isSubmitting.set(true);
    this.service.redeem(this.token, newPassword, newPasswordRepeat).subscribe({
      next: (result) => {
        this.email.set(result.email);
        this.state.set('success');
        this.isSubmitting.set(false);
      },
      error: (err: HttpErrorResponse) => {
        const parsed = toPasswordResetError(err);
        if (parsed.status === 400) {
          this.reasons.set(parsed.reasons);
        } else if (parsed.status === 410) {
          this.state.set('invalid');
        } else {
          this.genericError.set(true);
        }
        this.isSubmitting.set(false);
      },
    });
  }

  private collectReasons(): ValidationReason[] {
    const pw = this.form.controls.newPassword;
    const out: ValidationReason[] = [];
    if (pw.hasError('required') || pw.hasError('minlength')) {
      out.push('password_too_short');
    }
    if (pw.hasError('maxbytes')) {
      out.push('password_too_long');
    }
    if (this.form.hasError('password_mismatch')) {
      out.push('password_mismatch');
    }
    return out;
  }
}
