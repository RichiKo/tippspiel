import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { MaterialModule } from '../../../material.module';
import { PasswordResetService, toPasswordResetError } from '../../../password-reset/services/password-reset.service';

@Component({
  selector: 'ts-forgot-password',
  imports: [MaterialModule, ReactiveFormsModule, RouterLink, TranslateModule],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PasswordResetService);

  readonly contact = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly errorKey = signal<string | null>(null);
  readonly reasonKey = signal<string | null>(null);
  readonly hasSubmitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  constructor() {
    this.service.getContact().subscribe({
      next: (result) => this.contact.set(result.adminContact || null),
      error: () => this.contact.set(null),
    });
  }

  shouldShowError(): boolean {
    const control = this.form.controls.email;
    return control.invalid && (control.touched || this.hasSubmitted());
  }

  onSubmit(): void {
    this.hasSubmitted.set(true);
    this.errorKey.set(null);
    this.reasonKey.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.service.requestReset(this.form.controls.email.value).subscribe({
      next: () => {
        this.submitting.set(false);
        this.submitted.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        const mapped = toPasswordResetError(err);
        if (mapped.status === 404) {
          this.errorKey.set('account_not_found');
        } else if (mapped.status === 409) {
          this.errorKey.set('account_ambiguous');
        } else if (mapped.status === 400) {
          this.reasonKey.set(mapped.reasons[0] ?? 'email_invalid');
        } else {
          this.errorKey.set('generic');
        }
      },
    });
  }
}
