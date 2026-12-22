import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MatDatepicker } from '@angular/material/datepicker';
import { MatDatepickerInputHarness } from '@angular/material/datepicker/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TranslateModule } from '@ngx-translate/core';
import { PersistingService } from '../../auth/services/persisisting.service';
import { RoundDialogComponent } from '../../championship/components/round-dialog/round-dialog.component';
import { NotificationApiService } from '../notification-api.service';
import { RoundNotificationStatus } from '../notification.types';

describe('RoundDialogComponent notifications', () => {
  let fixture: ComponentFixture<RoundDialogComponent>;
  let api: jasmine.SpyObj<NotificationApiService>;
  const status: RoundNotificationStatus = {
    enabled: true,
    recipientUsers: 1,
    recipientDevices: 1,
    announced: false,
    previews: {
      new_round: { title: 'League', body: 'New round' },
      round_results: { title: 'League', body: 'Results' },
    },
    dispatches: [],
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj<NotificationApiService>(
      'NotificationApiService',
      ['roundStatus', 'send'],
    );
    api.roundStatus.and.resolveTo(status);
    api.send.and.resolveTo(null);
    await TestBed.configureTestingModule({
      imports: [RoundDialogComponent, TranslateModule.forRoot()],
      providers: [
        provideNoopAnimations(),
        { provide: NotificationApiService, useValue: api },
        {
          provide: PersistingService,
          useValue: { currentUser: signal({ id: 1, role: 'admin' }) },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RoundDialogComponent);
  });

  afterEach(() => TestBed.resetTestingModule());

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('does not instantiate the notification action in create mode or while closed', async () => {
    await render();
    fixture.componentRef.setInput('visible', true);
    await render();
    expect(
      fixture.nativeElement.querySelector('app-round-notification-action'),
    ).toBeNull();
    expect(api.roundStatus).not.toHaveBeenCalled();
  });

  it('uses Material date pickers and serializes round dates as UTC calendar days', async () => {
    fixture.componentRef.setInput('initialData', {
      name: 'Round 1',
      startDate: new Date('2026-03-08T00:00:00.000Z'),
      endDate: new Date('2026-03-09T00:00:00.000Z'),
    });
    fixture.componentRef.setInput('visible', true);
    await render();

    expect(fixture.debugElement.queryAll(By.directive(MatDatepicker)).length).toBe(2);
    const component = fixture.componentInstance;
    expect(component.startDate).toEqual(new Date(2026, 2, 8));
    expect(component.endDate).toEqual(new Date(2026, 2, 9));

    const saved = jasmine.createSpy('saved');
    component.confirmed.subscribe(saved);
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const start = await loader.getHarness(MatDatepickerInputHarness.with({ selector: '#round-start-date' }));
    const end = await loader.getHarness(MatDatepickerInputHarness.with({ selector: '#round-end-date' }));
    await start.openCalendar();
    await (await start.getCalendar()).selectCell({ text: '10' });
    await end.openCalendar();
    await (await end.getCalendar()).selectCell({ text: '11' });
    component.onSubmit();

    expect(saved).toHaveBeenCalledOnceWith({
      name: 'Round 1',
      startDate: new Date('2026-03-10T00:00:00.000Z'),
      endDate: new Date('2026-03-11T00:00:00.000Z'),
    });
  });

  it('allows creating a round without an end date', async () => {
    fixture.componentRef.setInput('visible', true);
    await render();

    const component = fixture.componentInstance;
    const saved = jasmine.createSpy('saved');
    component.confirmed.subscribe(saved);
    component.name = 'Single day';
    component.startDate = new Date(2026, 2, 8);
    component.onSubmit();

    expect(saved).toHaveBeenCalledOnceWith({
      name: 'Single day',
      startDate: new Date('2026-03-08T00:00:00.000Z'),
    });
  });

  it('announces an edited round independently of required form fields and saving', async () => {
    fixture.componentRef.setInput('roundId', 'round-1');
    fixture.componentRef.setInput('visible', true);
    await render();
    const action = fixture.nativeElement.querySelector(
      'app-round-notification-action',
    ) as HTMLElement;
    expect(action.closest('form')).toBeNull();
    expect(fixture.componentInstance.name).toBe('');
    expect(api.roundStatus).toHaveBeenCalledOnceWith('round-1');
    (
      action.querySelector(
        '[data-action="preview"] button',
      ) as HTMLButtonElement
    ).click();
    await render();
    const saved = jasmine.createSpy('saved');
    fixture.componentInstance.confirmed.subscribe(saved);
    (
      action.querySelector('[data-action="send"] button') as HTMLButtonElement
    ).click();
    await render();
    expect(api.send).toHaveBeenCalledWith(
      'round-1',
      'new_round',
      jasmine.any(String),
    );
    expect(saved).not.toHaveBeenCalled();
  });
});
