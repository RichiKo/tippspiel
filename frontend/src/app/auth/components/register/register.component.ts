import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MaterialModule } from '../../../material.module';
import { Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../services/auth.service';
import { PersistingService } from '../../services/persisisting.service';
import { PasswordStrengthMeterComponent } from '../password-strength-meter/password-strength-meter.component';

@Component({
  selector: 'ts-register',
  imports: [MaterialModule, ReactiveFormsModule, TranslateModule, PasswordStrengthMeterComponent],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.scss'],
})
export class RegisterComponent {
  authService = inject(AuthService);
  router = inject(Router);
  fb = inject(FormBuilder);
  persistingService = inject(PersistingService);
  translate = inject(TranslateService);

  switchMode = output<void>();

  isSubmitting = false;
  hasSubmitted = false;
  showPassword = false;
  showConfirmPassword = false;
  authError: string | null = null;
  passwordMismatchError: string | null = null;

  form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]],
  });

  onRegister(): void {
    this.hasSubmitted = true;
    this.authError = null;
    this.passwordMismatchError = null;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { username, email, password, confirmPassword } =
      this.form.getRawValue();
    if (password !== confirmPassword) {
      this.passwordMismatchError = this.translate.instant(
        'auth.register.errors.passwordMismatch',
      );
      return;
    }

    this.isSubmitting = true;
    this.authService.register(username, email, password).subscribe({
      next: (user) => {
        this.persistingService.save(user.user);
        this.router.navigate(['/dashboard']);
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 409) {
          this.authError = this.translate.instant(
            'auth.register.errors.conflict',
          );
        } else {
          this.authError = this.translate.instant('auth.register.errors.general');
        }
        this.isSubmitting = false;
      },
      complete: () => {
        this.isSubmitting = false;
      },
    });
  }

  toLogin(): void {
    this.switchMode.emit();
  }

  shouldShowError(
    controlName: 'username' | 'email' | 'password' | 'confirmPassword',
  ): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || this.hasSubmitted);
  }
}
