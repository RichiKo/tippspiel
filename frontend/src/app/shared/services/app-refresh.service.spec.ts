import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { AppRefreshService } from './app-refresh.service';

describe('AppRefreshService', () => {
  it('emits when the app is visible again and limits repeated events', fakeAsync(() => {
    const visibility = spyOnProperty(document, 'visibilityState', 'get').and.returnValue('hidden');
    spyOnProperty(window.navigator, 'onLine', 'get').and.returnValue(true);
    const refresh = jasmine.createSpy('refresh');
    const subscription = TestBed.inject(AppRefreshService).resumed$.subscribe(refresh);

    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).not.toHaveBeenCalled();

    visibility.and.returnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(refresh).toHaveBeenCalledTimes(1);

    tick(1_000);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    expect(refresh).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(refresh).toHaveBeenCalledTimes(1);
    tick(29_000);
    expect(refresh).toHaveBeenCalledTimes(2);

    subscription.unsubscribe();
  }));

  it('waits for connectivity when the app returns while offline', () => {
    spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible');
    const online = spyOnProperty(window.navigator, 'onLine', 'get').and.returnValue(false);
    const refresh = jasmine.createSpy('refresh');
    const subscription = TestBed.inject(AppRefreshService).resumed$.subscribe(refresh);

    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).not.toHaveBeenCalled();

    online.and.returnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(refresh).toHaveBeenCalledTimes(1);

    subscription.unsubscribe();
  });

  it('does not deliver a queued refresh while the app is in the background', fakeAsync(() => {
    const visibility = spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible');
    spyOnProperty(window.navigator, 'onLine', 'get').and.returnValue(true);
    const refresh = jasmine.createSpy('refresh');
    const subscription = TestBed.inject(AppRefreshService).resumed$.subscribe(refresh);

    document.dispatchEvent(new Event('visibilitychange'));
    tick(1_000);
    document.dispatchEvent(new Event('visibilitychange'));
    visibility.and.returnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    tick(29_000);

    expect(refresh).toHaveBeenCalledTimes(1);
    subscription.unsubscribe();
  }));
});
