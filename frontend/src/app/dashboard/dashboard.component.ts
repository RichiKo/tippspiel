import { Component, signal, inject, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Championship } from './types/championship.interface';
import { ChampionshipCardComponent } from './components/championship-card/championship-card.component';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ChampionshipService } from './services/championship.service';
import { PersistingService } from '../auth/services/persisisting.service';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AppRefreshService } from '../shared/services/app-refresh.service';

import { UiLoaderComponent } from '../ui-lib/public-api';

@Component({
  selector: 'app-dashboard',
  imports: [UiLoaderComponent, ChampionshipCardComponent, CommonModule, RouterModule, TranslateModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly championshipService = inject(ChampionshipService);
  private readonly persistingService = inject(PersistingService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private loadRequest: Subscription | null = null;

  championships = signal<Championship[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isAdmin = computed(
    () => this.persistingService.currentUser()?.role === 'admin'
  );
  readonly hasChampionships = computed(() => this.championships().length > 0);
  readonly sortedChampionships = computed(() => {
    return [...this.championships()].sort((a, b) => {
      const priorityDiff = this.getTypePriority(a) - this.getTypePriority(b);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      const createdAtDiff = this.toTimestamp(b.createdAt) - this.toTimestamp(a.createdAt);
      if (createdAtDiff !== 0) {
        return createdAtDiff;
      }

      return a.name.localeCompare(b.name, 'de');
    });
  });

  constructor() {
    this.loadChampionships();
    inject(AppRefreshService).resumed$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.isLoading()) this.loadChampionships(true);
      });
  }

  loadChampionships(background = false): void {
    this.loadRequest?.unsubscribe();
    if (!background) {
      this.isLoading.set(true);
      this.loadError.set(null);
    }

    this.loadRequest = this.championshipService
      .getAllChampionships()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.championships.set(data);
          this.loadError.set(null);
          this.isLoading.set(false);
        },
        error: () => {
          if (background) return;
          this.championships.set([]);
          this.loadError.set(this.translate.instant('dashboard.errors.loadFailed'));
          this.isLoading.set(false);
        },
      });
  }

  private getTypePriority(championship: Championship): number {
    if (championship.isActive && !championship.isPublic) {
      return 0;
    }

    if (championship.isActive && championship.isPublic) {
      return 1;
    }

    if (!championship.isActive && !championship.isPublic) {
      return 2;
    }

    return 3;
  }

  private toTimestamp(value: Date | string): number {
    if (value instanceof Date) {
      return value.getTime();
    }

    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
}
