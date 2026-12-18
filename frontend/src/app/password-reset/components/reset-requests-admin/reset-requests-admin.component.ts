import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { PasswordResetService } from '../../services/password-reset.service';
import { PasswordResetRequest } from '../../types/password-reset.types';
import { UiBadgeComponent } from '../../../ui-lib/components/badge/ui-badge.component';
import { UiPageHeaderComponent } from '../../../ui-lib/components/page-header/ui-page-header.component';

@Component({
  selector: 'app-reset-requests-admin',
  imports: [
    DatePipe,
    RouterLink,
    TranslateModule,
    UiBadgeComponent,
    UiPageHeaderComponent,
  ],
  templateUrl: './reset-requests-admin.component.html',
  styleUrl: './reset-requests-admin.component.scss',
})
export class ResetRequestsAdminComponent implements OnInit {
  private readonly service = inject(PasswordResetService);

  readonly requests = signal<PasswordResetRequest[]>([]);
  readonly loading = signal(false);
  readonly errorKey = signal<string | null>(null);

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.errorKey.set(null);
    this.service.listRequests().subscribe({
      next: (requests) => {
        this.requests.set(requests);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.requests.set([]);
        this.errorKey.set(this.toErrorKey(err));
        this.loading.set(false);
      },
    });
  }

  private toErrorKey(err: unknown): string {
    const status = err instanceof HttpErrorResponse ? err.status : 0;
    if (status === 401) return 'passwordReset.admin.loginRequired';
    if (status === 403) return 'passwordReset.admin.forbidden';
    return 'passwordReset.errors.generic';
  }
}
