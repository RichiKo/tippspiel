import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { asyncScheduler, EMPTY, filter, fromEvent, merge, share, throttleTime } from 'rxjs';

const REFRESH_INTERVAL_MS = 30_000;
const RESUME_EVENT_INTERVAL_MS = 100;

@Injectable({ providedIn: 'root' })
export class AppRefreshService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private lastResumeEventAt: number | null = null;

  readonly resumed$ = this.window
    ? merge(
        fromEvent(this.document, 'visibilitychange'),
        fromEvent<PageTransitionEvent>(this.window, 'pageshow').pipe(
          filter((event) => event.persisted),
        ),
        fromEvent(this.window, 'online'),
      ).pipe(
        filter(() => this.canRefresh()),
        filter(() => {
          const now = Date.now();
          if (
            this.lastResumeEventAt !== null &&
            now - this.lastResumeEventAt < RESUME_EVENT_INTERVAL_MS
          ) {
            return false;
          }
          this.lastResumeEventAt = now;
          return true;
        }),
        throttleTime(REFRESH_INTERVAL_MS, asyncScheduler, {
          leading: true,
          trailing: true,
        }),
        filter(() => this.canRefresh()),
        share(),
      )
    : EMPTY;

  private canRefresh(): boolean {
    return (
      this.document.visibilityState === 'visible' &&
      this.window?.navigator.onLine !== false
    );
  }
}
