import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { DateAdapter } from '@angular/material/core';
import { MatSelectHarness } from '@angular/material/select/testing';
import { TranslateModule } from '@ngx-translate/core';
import { MatTimepicker } from '@angular/material/timepicker';
import { GameDialogComponent } from './game-dialog.component';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Team, TeamOrigin } from '../../../teams/types/team.interface';
import { Game } from '../../types/game.interface';
import { PersistingService } from '../../../auth/services/persisisting.service';
import { CurrentUserInterface } from '../../../shared/types/current-user.interface';
import { NotificationApiService } from '../../../notifications/notification-api.service';
import { RoundNotificationStatus } from '../../../notifications/notification.types';

describe('GameDialogComponent', () => {
  let component: GameDialogComponent;
  let fixture: ComponentFixture<GameDialogComponent>;
  const team = (id: string, name: string): Team => ({
    id, name, shortName: id, logoUrl: '', origin: TeamOrigin.ENGLAND,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  });
  const game = (id: string, homeTeamId: string, awayTeamId: string, isClosed = false): Game => ({
    id, homeTeamId, awayTeamId, isClosed,
    roundId: 'round-1',
    kickoffTime: new Date('2026-02-01T18:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    homeScore: null,
    awayScore: null,
  });
  const currentUser = signal<CurrentUserInterface | null>(null);
  const notificationStatus: RoundNotificationStatus = {
    enabled: true, recipientUsers: 1, recipientDevices: 1, announced: false,
    previews: {
      new_round: { title: 'League', body: 'New round' },
      round_results: { title: 'League', body: 'Results' },
    },
    dispatches: [],
  };
  const notificationApi = {
    roundStatus: jasmine.createSpy('roundStatus').and.resolveTo(notificationStatus),
    send: jasmine.createSpy('send').and.resolveTo(null),
    retry: jasmine.createSpy('retry'),
  };

  beforeEach(async () => {
    currentUser.set(null);
    notificationApi.roundStatus.calls.reset();
    notificationApi.send.calls.reset();
    await TestBed.configureTestingModule({
      imports: [GameDialogComponent, TranslateModule.forRoot()],
      providers: [
        provideNoopAnimations(),
        { provide: PersistingService, useValue: { currentUser } },
        { provide: NotificationApiService, useValue: notificationApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GameDialogComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
  });

  it('allows an explicit round results notification without scores or valid form data', async () => {
    currentUser.set({ id: 1, username: 'Admin', email: 'admin@test.com', role: 'super_admin', image: null, token: '' });
    fixture.componentRef.setInput('gameId', 'game-1');
    fixture.componentRef.setInput('gameData', {
      id: 'game-1', roundId: 'round-1', homeTeamId: '', awayTeamId: '',
      homeScore: null, awayScore: null, isClosed: false,
      kickoffTime: new Date(), createdAt: new Date(),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const action = fixture.nativeElement.querySelector('app-round-notification-action') as HTMLElement;
    expect(action.closest('form')).toBeNull();
    expect(component.isValid()).toBeFalsy();
    expect(notificationApi.roundStatus).toHaveBeenCalledOnceWith('round-1');
    const preview = action.querySelector('[data-action="preview"] button') as HTMLButtonElement;
    expect(preview.disabled).toBeFalse();
    preview.click();
    fixture.detectChanges();
    const send = action.querySelector('[data-action="send"] button') as HTMLButtonElement;
    const saved = jasmine.createSpy('saved');
    component.confirmed.subscribe(saved);
    send.click();
    await fixture.whenStable();
    expect(notificationApi.send).toHaveBeenCalledWith('round-1', 'round_results', jasmine.any(String));
    expect(saved).not.toHaveBeenCalled();
  });

  it('uses a material timepicker with 15 minute interval', () => {
    const timepickerDebugEl = fixture.debugElement.query(By.directive(MatTimepicker));

    expect(timepickerDebugEl).not.toBeNull();

    const timepickerInstance = timepickerDebugEl.componentInstance as MatTimepicker<Date>;
    expect(timepickerInstance.interval()).toBe(900);
  });

  it('uses monday as first day of week in dialog date adapter', () => {
    const dateAdapter = fixture.debugElement.injector.get(DateAdapter<Date>);

    expect(dateAdapter.getFirstDayOfWeek()).toBe(1);
  });

  it('formats dates in German style in dialog date adapter', () => {
    const dateAdapter = fixture.debugElement.injector.get(DateAdapter<Date>);
    const formatted = dateAdapter
      .format(new Date(2026, 1, 18), {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      })
      .replace(/\s/g, '');

    expect(formatted).toMatch(/^18\.\d{1,2}\.2026$/);
  });

  it('uses tel numeric attributes for result score inputs', () => {
    fixture.componentRef.setInput('gameId', 'game-1');
    fixture.detectChanges();

    const homeInput = fixture.nativeElement.querySelector(
      'input[name="homeScore"]',
    ) as HTMLInputElement;
    const awayInput = fixture.nativeElement.querySelector(
      'input[name="awayScore"]',
    ) as HTMLInputElement;

    expect(homeInput).toBeTruthy();
    expect(awayInput).toBeTruthy();
    expect(homeInput.type).toBe('tel');
    expect(homeInput.getAttribute('inputmode')).toBe('numeric');
    expect(homeInput.getAttribute('pattern')).toBe('[0-9]*');
    expect(homeInput.getAttribute('maxlength')).toBe('1');
    expect(homeInput.getAttribute('enterkeyhint')).toBe('done');
    expect(homeInput.getAttribute('autocomplete')).toBe('off');
  });

  it('renders result score inputs in a compact score row', () => {
    fixture.componentRef.setInput('gameId', 'game-1');
    fixture.componentRef.setInput('teams', [
      {
        id: 'team-1',
        name: 'Arsenal',
        shortName: 'ARS',
        logoUrl: 'https://example.com/arsenal.png',
        origin: TeamOrigin.ENGLAND,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        id: 'team-2',
        name: 'Chelsea',
        shortName: 'CHE',
        logoUrl: 'https://example.com/chelsea.png',
        origin: TeamOrigin.ENGLAND,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
      },
    ]);
    component.homeTeamId = 'team-1';
    component.awayTeamId = 'team-2';
    fixture.detectChanges();

    const scoreRow = fixture.nativeElement.querySelector(
      '.result-score-row',
    ) as HTMLElement;
    const separator = fixture.nativeElement.querySelector(
      '.result-score-separator',
    ) as HTMLElement;

    expect(scoreRow).toBeTruthy();
    expect(scoreRow.querySelector('input[name="homeScore"]')).toBeTruthy();
    expect(scoreRow.querySelector('input[name="awayScore"]')).toBeTruthy();
    expect(separator.textContent?.trim()).toBe(':');
    expect(scoreRow.textContent).toContain('Arsenal');
    expect(scoreRow.textContent).toContain('Chelsea');
    expect(scoreRow.querySelector('img[alt="Arsenal"]')).toBeTruthy();
    expect(scoreRow.querySelector('img[alt="Chelsea"]')).toBeTruthy();
  });

  it('moves focus from home score to away score after one digit', () => {
    fixture.componentRef.setInput('gameId', 'game-1');
    fixture.detectChanges();

    const homeInput = fixture.nativeElement.querySelector(
      'input[name="homeScore"]',
    ) as HTMLInputElement;
    const awayInput = fixture.nativeElement.querySelector(
      'input[name="awayScore"]',
    ) as HTMLInputElement;
    spyOn(awayInput, 'focus');
    spyOn(awayInput, 'select');

    homeInput.value = '2';
    homeInput.dispatchEvent(new Event('input'));

    expect(component.homeScore).toBe(2);
    expect(awayInput.focus).toHaveBeenCalled();
    expect(awayInput.select).toHaveBeenCalled();
  });

  it('moves focus back to home score on backspace from empty away score', () => {
    fixture.componentRef.setInput('gameId', 'game-1');
    fixture.detectChanges();

    const homeInput = fixture.nativeElement.querySelector(
      'input[name="homeScore"]',
    ) as HTMLInputElement;
    const awayInput = fixture.nativeElement.querySelector(
      'input[name="awayScore"]',
    ) as HTMLInputElement;
    spyOn(homeInput, 'focus');
    spyOn(homeInput, 'select');

    awayInput.value = '';
    awayInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));

    expect(homeInput.focus).toHaveBeenCalled();
    expect(homeInput.select).toHaveBeenCalled();
  });

  it('sanitizes non-digit characters in result score inputs', () => {
    fixture.componentRef.setInput('gameId', 'game-1');
    fixture.detectChanges();

    const homeInput = fixture.nativeElement.querySelector(
      'input[name="homeScore"]',
    ) as HTMLInputElement;
    const awayInput = fixture.nativeElement.querySelector(
      'input[name="awayScore"]',
    ) as HTMLInputElement;

    homeInput.value = '1a-2';
    homeInput.dispatchEvent(new Event('input'));

    awayInput.value = '7x3';
    awayInput.dispatchEvent(new Event('input'));

    expect(homeInput.value).toBe('1');
    expect(awayInput.value).toBe('7');
    expect(component.homeScore).toBe(1);
    expect(component.awayScore).toBe(7);
  });

  it('sorts team select options alphabetically by name', () => {
    fixture.componentRef.setInput('teams', [
      {
        id: 'team-2',
        name: 'Juventus',
        shortName: 'JUV',
        logoUrl: 'https://example.com/juve.png',
        origin: TeamOrigin.ITALY,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
      },
      {
        id: 'team-1',
        name: 'Barcelona',
        shortName: 'BAR',
        logoUrl: 'https://example.com/barca.png',
        origin: TeamOrigin.SPAIN,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
    fixture.detectChanges();

    expect(component.sortedTeams().map((team) => team.name)).toEqual([
      'Barcelona',
      'Juventus',
    ]);
  });

  it('hides eliminated teams and disables teams assigned to open or finished games in both selects', async () => {
    fixture.componentRef.setInput('teams', [
      team('eliminated', 'Barcelona'),
      team('open-home', 'Arsenal'),
      team('open-away', 'Bayern'),
      team('finished-home', 'Dortmund'),
      team('finished-away', 'Milan'),
      team('available', 'Chelsea'),
      team('available-2', 'Valencia'),
    ]);
    fixture.componentRef.setInput('eliminatedTeamIds', ['eliminated']);
    fixture.componentRef.setInput('roundGames', [
      game('open', 'open-home', 'open-away'),
      game('finished', 'finished-home', 'finished-away', true),
    ]);
    fixture.detectChanges();

    const loader = TestbedHarnessEnvironment.loader(fixture);
    const [home, away] = await loader.getAllHarnesses(MatSelectHarness);
    await home.open();
    expect(await Promise.all((await home.getOptions()).slice(1).map((option) => option.getText())))
      .toEqual(['Chelsea', 'Valencia', 'Arsenal', 'Bayern', 'Dortmund', 'Milan']);
    expect(await home.getOptions({ text: /Barcelona/ })).toEqual([]);
    for (const name of ['Arsenal', 'Bayern', 'Dortmund', 'Milan']) {
      const [option] = await home.getOptions({ text: name });
      expect(await option.isDisabled()).toBeTrue();
    }
    const [available] = await home.getOptions({ text: 'Chelsea' });
    expect(await available.isDisabled()).toBeFalse();
    await home.clickOptions({ text: 'Chelsea' });

    await away.open();
    expect(await Promise.all((await away.getOptions()).slice(1).map((option) => option.getText())))
      .toEqual(['Valencia', 'Arsenal', 'Bayern', 'Chelsea', 'Dortmund', 'Milan']);
    expect(await away.getOptions({ text: /Barcelona/ })).toEqual([]);
    for (const name of ['Arsenal', 'Bayern', 'Dortmund', 'Milan', 'Chelsea']) {
      const [option] = await away.getOptions({ text: name });
      expect(await option.isDisabled()).toBeTrue();
    }
    await away.close();
  });

  it('prevents new games from being submitted with eliminated, assigned or identical teams', () => {
    fixture.componentRef.setInput('teams', [
      team('eliminated', 'Barcelona'), team('assigned', 'Arsenal'),
      team('free-1', 'Bayern'), team('free-2', 'Chelsea'),
    ]);
    fixture.componentRef.setInput('eliminatedTeamIds', ['eliminated']);
    fixture.componentRef.setInput('roundGames', [game('other', 'assigned', 'other-team')]);
    fixture.detectChanges();

    component.kickoffDate = new Date(2026, 1, 1);
    component.kickoffTime = new Date(2026, 1, 1, 18);
    component.awayTeamId = 'free-2';
    const saved = jasmine.createSpy('saved');
    component.confirmed.subscribe(saved);

    for (const homeTeamId of ['eliminated', 'assigned', 'free-2']) {
      component.homeTeamId = homeTeamId;
      expect(component.isValid()).toBeFalse();
      component.onSubmit();
    }
    expect(saved).not.toHaveBeenCalled();

    component.homeTeamId = 'free-1';
    expect(component.isValid()).toBeTrue();
    component.onSubmit();
    expect(saved).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      homeTeamId: 'free-1', awayTeamId: 'free-2',
    }));
  });

  it('keeps an eliminated original team selected when correcting a result', () => {
    const existing = game('current', 'eliminated', 'free', true);
    fixture.componentRef.setInput('teams', [
      team('eliminated', 'Barcelona'), team('free', 'Bayern'), team('assigned', 'Arsenal'),
    ]);
    fixture.componentRef.setInput('eliminatedTeamIds', ['eliminated']);
    fixture.componentRef.setInput('roundGames', [existing, game('other', 'assigned', 'other-team')]);
    fixture.componentRef.setInput('gameId', existing.id);
    fixture.componentRef.setInput('gameData', existing);
    fixture.detectChanges();

    expect(component.getTeamOptions('home').map((option) => option.id)).toContain('eliminated');
    expect(component.getTeamOptions('away').map((option) => option.id)).not.toContain('eliminated');
    expect(component.isTeamDisabled('eliminated', 'home')).toBeFalse();
    expect(component.isTeamDisabled('free', 'away')).toBeFalse();
    expect(component.isValid()).toBeTrue();

    const saved = jasmine.createSpy('saved');
    component.confirmed.subscribe(saved);
    component.homeScore = 2;
    component.awayScore = 1;
    component.onSubmit();
    expect(saved).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      homeTeamId: 'eliminated', awayTeamId: 'free', homeScore: 2, awayScore: 1,
    }));
  });

  it('uses the same assignment rules when replacing a team in an existing game', () => {
    const existing = game('current', 'eliminated', 'original');
    fixture.componentRef.setInput('teams', [
      team('eliminated', 'Barcelona'), team('original', 'Bayern'),
      team('assigned', 'Arsenal'), team('free', 'Chelsea'),
    ]);
    fixture.componentRef.setInput('eliminatedTeamIds', ['eliminated']);
    fixture.componentRef.setInput('roundGames', [existing, game('other', 'other-team', 'assigned')]);
    fixture.componentRef.setInput('gameId', existing.id);
    fixture.componentRef.setInput('gameData', existing);
    fixture.detectChanges();

    component.homeTeamId = 'assigned';
    expect(component.isValid()).toBeFalse();
    component.homeTeamId = 'free';
    expect(component.getTeamOptions('home').map((option) => option.id)).not.toContain('eliminated');
    expect(component.isValid()).toBeTrue();
    component.awayTeamId = 'eliminated';
    expect(component.isValid()).toBeFalse();
    component.awayTeamId = 'original';
    expect(component.isValid()).toBeTrue();
  });

  it('locks body scroll while dialog is visible and restores it after close', () => {
    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();

    const previousOverflow = document.body.style.overflow;
    try {
      document.body.style.overflow = 'auto';

      fixture.componentRef.setInput('visible', true);
      fixture.detectChanges();
      expect(document.body.style.overflow).toBe('hidden');

      fixture.componentRef.setInput('visible', false);
      fixture.detectChanges();
      expect(document.body.style.overflow).toBe('auto');
    } finally {
      document.body.style.overflow = previousOverflow;
    }
  });
});
