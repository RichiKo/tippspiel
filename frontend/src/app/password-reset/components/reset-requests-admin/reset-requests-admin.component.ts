import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { Clipboard } from '@angular/cdk/clipboard';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { PersistingService } from '../../../auth/services/persisisting.service';
import { PasswordResetService } from '../../services/password-reset.service';
import { PasswordResetRequest } from '../../types/password-reset.types';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { UiBadgeComponent } from '../../../ui-lib/components/badge/ui-badge.component';
import { UiButtonComponent } from '../../../ui-lib/components/button/ui-button.component';
import { UiCardComponent } from '../../../ui-lib/components/card/ui-card.component';
import { UiPageHeaderComponent } from '../../../ui-lib/components/page-header/ui-page-header.component';

import { UiLoaderComponent } from '../../../ui-lib/components/loader/ui-loader.component';

@Component({
  selector: 'app-reset-requests-admin',
  imports: [
    UiLoaderComponent,
    DatePipe,
    TranslateModule,
    ConfirmationDialogComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiCardComponent,
    UiPageHeaderComponent,
  ],
  templateUrl: './reset-requests-admin.component.html',
  styleUrl: './reset-requests-admin.component.scss',
})
export class ResetRequestsAdminComponent implements OnInit {
  private readonly service = inject(PasswordResetService);
  private readonly clipboard = inject(Clipboard);
  private readonly persisting = inject(PersistingService);
  private readonly router = inject(Router);

  readonly requests = signal<PasswordResetRequest[]>([]);
  readonly loading = signal(false);
  readonly errorKey = signal<string | null>(null);

  readonly generated = signal<{
    userId: number;
    link: string;
    expiresAt: string;
  } | null>(null);
  readonly copyState = signal<'idle' | 'copied' | 'failed'>('idle');
  readonly actionMessageKey = signal<string | null>(null);
  /** The one admin action in flight; while set, every row's actions are locked (AC-11, G-08). */
  readonly busy = signal<{ userId: number; action: 'link' | 'discard' } | null>(null);
  readonly anyBusy = computed(() => this.busy() !== null);
  readonly discardTarget = signal<PasswordResetRequest | null>(null);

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
        this.logoutOnUnauthorized(err);
        this.requests.set([]);
        this.errorKey.set(this.toErrorKey(err));
        this.loading.set(false);
      },
    });
  }

  createLink(userId: number): void {
    if (this.anyBusy()) return;
    this.busy.set({ userId, action: 'link' });
    this.actionMessageKey.set(null);
    this.copyState.set('idle');
    this.service
      .createLink(userId)
      .pipe(finalize(() => this.busy.set(null)))
      .subscribe({
      next: (res) => {
        this.generated.set({
          userId,
          link: `${window.location.origin}/reset-password#${res.token}`,
          expiresAt: res.expiresAt,
        });
        this.reload();
      },
      error: (err: unknown) => {
        this.generated.set(null);
        if (this.conflictCode(err) === 'request_not_linkable') {
          this.actionMessageKey.set('passwordReset.admin.notLinkableExplain');
          this.reload();
          return;
        }
        this.showActionError(err);
      },
    });
  }

  copyLink(): void {
    const link = this.generated()?.link;
    if (!link) return;
    this.copyState.set(this.clipboard.copy(link) ? 'copied' : 'failed');
  }

  closeLink(): void {
    this.generated.set(null);
    this.copyState.set('idle');
  }

  askDiscard(request: PasswordResetRequest): void {
    if (this.anyBusy()) return;
    this.discardTarget.set(request);
  }

  cancelDiscard(): void {
    this.discardTarget.set(null);
  }

  confirmDiscard(): void {
    const target = this.discardTarget();
    this.discardTarget.set(null);
    if (!target || this.anyBusy()) return;
    this.busy.set({ userId: target.userId, action: 'discard' });
    this.actionMessageKey.set(null);
    this.service
      .discard(target.userId)
      .pipe(finalize(() => this.busy.set(null)))
      .subscribe({
      next: () => {
        if (this.generated()?.userId === target.userId) this.closeLink();
        this.reload();
      },
      error: (err: unknown) => {
        if (this.conflictCode(err) === 'request_not_open') {
          this.actionMessageKey.set('passwordReset.admin.notOpenHint');
          this.reload();
          return;
        }
        this.showActionError(err);
      },
    });
  }

  private conflictCode(err: unknown): string | null {
    if (!(err instanceof HttpErrorResponse) || err.status !== 409) return null;
    const code = (err.error as { code?: string } | null)?.code ?? '';
    return code.replace(/^password_reset\./, '');
  }

  private logoutOnUnauthorized(err: unknown): void {
    if (!(err instanceof HttpErrorResponse) || err.status !== 401) return;
    this.persisting.clear();
    void this.router.navigate(['/']);
  }

  private showActionError(err: unknown): void {
    this.logoutOnUnauthorized(err);
    this.actionMessageKey.set(this.toErrorKey(err));
  }

  private toErrorKey(err: unknown): string {
    const status = err instanceof HttpErrorResponse ? err.status : 0;
    if (status === 401) return 'passwordReset.admin.loginRequired';
    if (status === 403) return 'passwordReset.admin.forbidden';
    return 'passwordReset.errors.generic';
  }
}
