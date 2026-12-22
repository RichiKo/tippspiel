import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { ChampionshipDetailComponent } from './championship-detail.component';
import { GameDialogComponent } from './components/game-dialog/game-dialog.component';
import { ChampionshipService } from '../dashboard/services/championship.service';
import { RoundService } from './services/round.service';
import { GameService } from './services/game.service';
import { TipService } from './services/tip.service';
import { BonusService } from '../bonus/services/bonus.service';
import { RankingService } from './services/ranking.service';
import { PersistingService } from '../auth/services/persisisting.service';
import { AppRefreshService } from '../shared/services/app-refresh.service';
import { Game } from './types/game.interface';
import { Round } from './types/round.interface';
import { Tip } from './types/tip.interface';
import { TeamOrigin } from '../teams/types/team.interface';

describe('ChampionshipDetailComponent', () => {
  let component: ChampionshipDetailComponent;
  let fixture: ComponentFixture<ChampionshipDetailComponent>;
  let resumed: Subject<void>;
  let queryParams = convertToParamMap({});

  const createRound = (
    id: string,
    startDate: string,
    endDate: string | null,
    createdAt = '2026-01-01T00:00:00.000Z',
  ): Round => ({
    id,
    name: `Runde ${id}`,
    startDate: new Date(startDate),
    endDate: endDate ? new Date(endDate) : null,
    championshipId: 'champ-1',
    createdAt: new Date(createdAt),
  });

  const closedGame: Game = {
    id: 'g1',
    homeTeamId: 'h1',
    awayTeamId: 'a1',
    kickoffTime: new Date('2026-02-01T12:00:00.000Z'),
    roundId: 'r1',
    homeScore: 2,
    awayScore: 1,
    isClosed: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  const openGame: Game = {
    id: 'g2',
    homeTeamId: 'h2',
    awayTeamId: 'a2',
    kickoffTime: new Date('2026-02-02T12:00:00.000Z'),
    roundId: 'r1',
    homeScore: null,
    awayScore: null,
    isClosed: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  const defaultUserTips: Tip[] = [
    {
      gameId: 'g1',
      championshipId: 'champ-1',
      userId: 1,
      homeTeamGoals: 2,
      awayTeamGoals: 1,
      points: 3,
      outcomeType: 'exact',
    },
  ];

  const defaultGameTips = (gameId: string) => of<Tip[]>(
    gameId === 'g2'
      ? [{
          gameId: 'g2',
          championshipId: 'champ-1',
          userId: 2,
          homeTeamGoals: null,
          awayTeamGoals: null,
          points: 0,
          outcomeType: 'notTipped',
          user: { id: 2, username: 'Ivan', email: 'i@test.com' },
        }]
      : [{
          ...defaultUserTips[0],
          user: { id: 1, username: 'Richi', email: 'r@test.com' },
        }],
  );

  const defaultRounds: Round[] = [
    {
      id: 'r1',
      name: 'Runde 1',
      startDate: new Date('2026-02-01T00:00:00.000Z'),
      endDate: new Date('2026-02-03T00:00:00.000Z'),
      championshipId: 'champ-1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  ];

  const mockChampionshipService = {
    getChampionshipById: jasmine
      .createSpy('getChampionshipById')
      .and.returnValue(
        of({
          id: 'champ-1',
          name: 'CL 2026',
          description: '',
          image: '',
          isPublic: true,
          isActive: true,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          teamIds: [],
          eliminatedTeamIds: [],
          roundPredictionProgress: [
            {
              roundId: 'r1',
              roundName: 'Runde 1',
              isRoundOpenForTips: true,
              totalUsers: 20,
              totalMatchesInRound: 3,
              totalPossiblePredictions: 60,
              submittedPredictions: 9,
              progressPercent: 15,
            },
          ],
        }),
      ),
    getChampionshipTeams: jasmine
      .createSpy('getChampionshipTeams')
      .and.returnValue(of([])),
  };

  const mockRoundService = {
    getRoundsByChampionship: jasmine
      .createSpy('getRoundsByChampionship')
      .and.returnValue(of(defaultRounds)),
    createRound: jasmine.createSpy('createRound').and.returnValue(of()),
    updateRound: jasmine
      .createSpy('updateRound')
      .and.callFake((id: string, dto: { name: string; startDate: Date; endDate?: Date }) =>
        of({
          id,
          name: dto.name,
          startDate: dto.startDate,
          endDate: dto.endDate ?? null,
          championshipId: 'champ-1',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ),
    deleteRound: jasmine.createSpy('deleteRound').and.returnValue(of(void 0)),
  };

  const mockGameService = {
    getGamesByChampionship: jasmine
      .createSpy('getGamesByChampionship')
      .and.callFake(() => of([closedGame, openGame])),
    createGame: jasmine.createSpy('createGame').and.returnValue(of(closedGame)),
    updateGame: jasmine.createSpy('updateGame').and.returnValue(of(closedGame)),
    updateGameResult: jasmine
      .createSpy('updateGameResult')
      .and.returnValue(of(closedGame)),
    deleteGame: jasmine.createSpy('deleteGame').and.returnValue(of(void 0)),
  };

  const mockTipService = {
    getUserTipsForChampionship: jasmine
      .createSpy('getUserTipsForChampionship')
      .and.returnValue(of(defaultUserTips)),
    getTipsForGame: jasmine
      .createSpy('getTipsForGame')
      .and.callFake(defaultGameTips),
    createOrUpdateTip: jasmine.createSpy('createOrUpdateTip').and.returnValue(
      of({
        gameId: 'g1',
        championshipId: 'champ-1',
        userId: 1,
        homeTeamGoals: 2,
        awayTeamGoals: 1,
        points: 3,
        outcomeType: 'exact',
      }),
    ),
  };

  const mockBonusService = {
    getActiveBonusRules: jasmine
      .createSpy('getActiveBonusRules')
      .and.returnValue(of([])),
  };

  const mockRankingService = {
    getRankingByChampionship: jasmine
      .createSpy('getRankingByChampionship')
      .and.returnValue(
        of([
          {
            id: 'rank-1',
            championshipId: 'champ-1',
            userId: 1,
            rank: 1,
            exactHits: 1,
            goalDiffHits: 0,
            tendencyHits: 0,
            missedTips: 0,
            totalPoints: 3,
            bonusPoints: 0,
            updatedAt: new Date('2026-02-01T13:00:00.000Z'),
            user: { id: 1, username: 'Richi', email: 'r@test.com' },
          },
        ]),
      ),
  };

  const mockPersistingService = {
    currentUser: signal({
      id: 1,
      username: 'Richi',
      email: 'r@test.com',
      role: 'user',
      image: null,
      token: 'token',
    }),
  };

  beforeEach(async () => {
    resumed = new Subject<void>();
    queryParams = convertToParamMap({});
    mockRoundService.getRoundsByChampionship.and.returnValue(of(defaultRounds));
    mockGameService.getGamesByChampionship.and.callFake(() => of([closedGame, openGame]));
    mockGameService.createGame.and.returnValue(of(closedGame));
    mockGameService.updateGame.and.returnValue(of(closedGame));
    mockGameService.updateGameResult.and.returnValue(of(closedGame));
    mockTipService.getUserTipsForChampionship.and.returnValue(of(defaultUserTips));
    mockTipService.getTipsForGame.and.callFake(defaultGameTips);

    await TestBed.configureTestingModule({
      imports: [ChampionshipDetailComponent, TranslateModule.forRoot()],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 'champ-1' }),
              get queryParamMap() { return queryParams; },
            },
          },
        },
        {
          provide: Router,
          useValue: {
            navigate: jasmine.createSpy('navigate'),
            events: of({}),
            createUrlTree: jasmine.createSpy('createUrlTree').and.returnValue({}),
            serializeUrl: jasmine.createSpy('serializeUrl').and.returnValue('/'),
          },
        },
        { provide: ChampionshipService, useValue: mockChampionshipService },
        { provide: RoundService, useValue: mockRoundService },
        { provide: GameService, useValue: mockGameService },
        { provide: TipService, useValue: mockTipService },
        { provide: BonusService, useValue: mockBonusService },
        { provide: RankingService, useValue: mockRankingService },
        { provide: PersistingService, useValue: mockPersistingService },
        { provide: AppRefreshService, useValue: { resumed$: resumed } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChampionshipDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('selects the tour from a notification link and falls back for a deleted tour', () => {
    const rounds = [createRound('old', '2026-01-01', null), createRound('new', '2027-01-01', null)];
    mockRoundService.getRoundsByChampionship.and.returnValue(of(rounds));
    queryParams = convertToParamMap({ roundId: 'old' });
    component['loadRounds']();
    expect(component.selectedRound()?.id).toBe('old');
    queryParams = convertToParamMap({ roundId: 'deleted' });
    component['loadRounds']();
    expect(component.selectedRound()).not.toBeNull();
    expect(component.selectedRound()?.id).not.toBe('deleted');
  });

  it('allows super-admin to open the tour edit dialog', () => {
    mockPersistingService.currentUser.set({ ...mockPersistingService.currentUser(), role: 'super_admin' });
    component.onEditRound();
    expect(component.showRoundDialog()).toBeTrue();
  });

  it('should switch to table view and render ranking table view', () => {
    const tableToggle = fixture.nativeElement.querySelector(
      '[data-testid="view-toggle-table"]',
    ) as HTMLButtonElement;

    expect(tableToggle).toBeTruthy();

    tableToggle.click();
    fixture.detectChanges();

    expect(component.selectedView()).toBe('table');
    expect(
      fixture.nativeElement.querySelector('[data-testid="view-table"]'),
    ).toBeTruthy();
  });

  it('should hide the open games section in table view', () => {
    expect(component.openGames().length).toBe(1);
    expect(
      fixture.nativeElement.querySelector('.open-games-section'),
    ).toBeTruthy();

    component.selectedView.set('table');
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('.open-games-section'),
    ).toBeNull();
  });

  it('should provide participant tips to the My Games match toggle', () => {
    const toggle = fixture.nativeElement.querySelector(
      '[data-testid="view-my"] .my-tips-toggle',
    ) as HTMLButtonElement;

    expect(toggle).toBeTruthy();
    expect(toggle.disabled).toBeFalse();
  });

  it('should refresh My Games points after saving and correcting a result', () => {
    const tip: Tip = {
      gameId: openGame.id,
      championshipId: 'champ-1',
      userId: 1,
      homeTeamGoals: 2,
      awayTeamGoals: 1,
      points: null,
      outcomeType: null,
    };
    component.userTips.update((tips) => new Map(tips).set(tip.gameId, tip));

    const finishedGame = { ...openGame, homeScore: 2, awayScore: 1, isClosed: true };
    mockGameService.updateGameResult.and.returnValue(of(finishedGame));
    mockTipService.getUserTipsForChampionship.and.returnValue(
      of([...defaultUserTips, { ...tip, points: 3, outcomeType: 'exact' }]),
    );

    component.onEditGame(openGame);
    component.onGameDialogConfirmed(finishedGame);
    fixture.detectChanges();

    const points = () => fixture.nativeElement.querySelector(
      '[data-testid="view-my"] [data-game-id="g2"] .my-points',
    ) as HTMLElement | null;

    expect(points()?.textContent?.trim()).toMatch(/^3\s/);

    const correctedGame = { ...finishedGame, homeScore: 3, awayScore: 2 };
    mockGameService.updateGameResult.and.returnValue(of(correctedGame));
    mockTipService.getUserTipsForChampionship.and.returnValue(
      of([...defaultUserTips, { ...tip, points: 2, outcomeType: 'goalDiff' }]),
    );

    component.onEditGame(finishedGame);
    component.onGameDialogConfirmed(correctedGame);
    fixture.detectChanges();

    expect(points()?.textContent?.trim()).toMatch(/^2\s/);
    expect(component.selectedView()).toBe('myGames');
  });

  it('refreshes game results and points on resume without changing the selected round or view', () => {
    const finishedGame = { ...openGame, homeScore: 2, awayScore: 1, isClosed: true };
    const evaluatedTip: Tip = { ...defaultUserTips[0], gameId: finishedGame.id };
    const upcomingRound = createRound('r2', '2099-01-01', null);
    mockRoundService.getRoundsByChampionship.and.returnValue(of([...defaultRounds, upcomingRound]));
    mockGameService.getGamesByChampionship.and.returnValue(of([closedGame, finishedGame]));
    mockTipService.getUserTipsForChampionship.and.returnValue(of([...defaultUserTips, evaluatedTip]));
    mockTipService.getTipsForGame.and.callFake((gameId: string) =>
      gameId === finishedGame.id ? of([evaluatedTip]) : defaultGameTips(gameId),
    );

    resumed.next();
    fixture.detectChanges();

    expect(component.selectedRound()?.id).toBe('r1');
    expect(component.selectedView()).toBe('myGames');
    expect(component.rounds()).toContain(upcomingRound);
    expect(component.finishedGames().length).toBe(2);
    expect(component.gameTips().get(finishedGame.id)?.[0].points).toBe(3);
    expect(component.spieltagRankingRows().find((row) => row.userId === 1)?.total).toBe(6);
    const points = fixture.nativeElement.querySelector(
      '[data-testid="view-my"] [data-game-id="g2"] .my-points',
    ) as HTMLElement | null;
    expect(points?.textContent?.trim()).toMatch(/^3\s/);
  });

  it('retains the displayed results when a resume request fails', () => {
    mockGameService.getGamesByChampionship.and.returnValue(throwError(() => new Error('offline')));
    const games = component.games();
    const tips = component.userTips();

    resumed.next();
    fixture.detectChanges();

    expect(component.games()).toBe(games);
    expect(component.userTips()).toBe(tips);
    expect(component.error()).toBeNull();
    expect(component.isLoading()).toBeFalse();
  });

  it('does not overwrite a manually selected round with an older refresh response', () => {
    const delayedGames = new Subject<Game[]>();
    mockGameService.getGamesByChampionship.and.returnValue(delayedGames);
    resumed.next();

    const nextRound = createRound('r2', '2099-01-01', null);
    const nextGame = { ...openGame, id: 'g3', roundId: nextRound.id };
    mockGameService.getGamesByChampionship.and.returnValue(of([nextGame]));
    component.selectRound(nextRound);

    delayedGames.next([closedGame]);
    delayedGames.complete();

    expect(component.selectedRound()?.id).toBe(nextRound.id);
    expect(component.games().map((game) => game.id)).toEqual([nextGame.id]);
  });

  it('should group all predictions by calendar day and show the time only in each game card', () => {
    component.games.set([
      closedGame,
      {
        ...closedGame,
        id: 'g3',
        kickoffTime: new Date('2026-02-01T15:30:00.000Z'),
      },
    ]);
    component.selectedView.set('allGames');
    fixture.detectChanges();

    const dateHeadings = fixture.nativeElement.querySelectorAll(
      '[data-testid="view-all"] .game-date-header',
    ) as NodeListOf<HTMLElement>;
    const kickoffTimes = fixture.nativeElement.querySelectorAll(
      '[data-testid="view-all"] .kickoff-time',
    ) as NodeListOf<HTMLElement>;

    expect(dateHeadings.length).toBe(1);
    expect(dateHeadings[0].textContent).not.toContain(':');
    expect(kickoffTimes.length).toBe(2);
  });

  it('should use the game kickoff time typography for the all predictions date heading', () => {
    component.selectedView.set('allGames');
    fixture.detectChanges();

    const dateHeading = fixture.nativeElement.querySelector(
      '[data-testid="view-all"] .game-date-header',
    ) as HTMLElement;
    const kickoffTime = fixture.nativeElement.querySelector(
      '[data-testid="view-all"] .kickoff-time',
    ) as HTMLElement;
    const dateStyles = getComputedStyle(dateHeading);
    const timeStyles = getComputedStyle(kickoffTime);

    expect(dateStyles.fontSize).toBe(timeStyles.fontSize);
    expect(dateStyles.fontWeight).toBe(timeStyles.fontWeight);
    expect(dateStyles.letterSpacing).toBe(timeStyles.letterSpacing);
    expect(dateStyles.color).toBe(timeStyles.color);
    expect(dateStyles.textTransform).toBe(timeStyles.textTransform);
  });

  it('should hide the open games section when there are no open games', () => {
    component.games.set([closedGame]);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('.open-games-section'),
    ).toBeNull();
  });

  it('should keep medal badges without highlighting top-three Spieltag rows', () => {
    component.games.set([closedGame]);
    component.rankingParticipants.set([
      { userId: 1, username: 'Anna' },
      { userId: 2, username: 'Ben' },
      { userId: 3, username: 'Clara' },
      { userId: 4, username: 'Dora' },
      { userId: 5, username: 'Emil' },
    ]);
    component.gameTips.set(
      new Map([
        [
          'g1',
          [
            {
              gameId: 'g1',
              championshipId: 'champ-1',
              userId: 1,
              homeTeamGoals: 2,
              awayTeamGoals: 1,
              points: 3,
              outcomeType: 'exact',
            },
            {
              gameId: 'g1',
              championshipId: 'champ-1',
              userId: 2,
              homeTeamGoals: 2,
              awayTeamGoals: 0,
              points: 2,
              outcomeType: 'goalDiff',
            },
            {
              gameId: 'g1',
              championshipId: 'champ-1',
              userId: 3,
              homeTeamGoals: 1,
              awayTeamGoals: 0,
              points: 1,
              outcomeType: 'tendency',
            },
            {
              gameId: 'g1',
              championshipId: 'champ-1',
              userId: 4,
              homeTeamGoals: 1,
              awayTeamGoals: 0,
              points: 1,
              outcomeType: 'tendency',
            },
            {
              gameId: 'g1',
              championshipId: 'champ-1',
              userId: 5,
              homeTeamGoals: 0,
              awayTeamGoals: 2,
              points: 0,
              outcomeType: 'missed',
            },
          ],
        ],
      ]),
    );
    component.selectedView.set('table');
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(
      '.spieltags-table tbody tr',
    ) as NodeListOf<HTMLElement>;
    const rankPills = fixture.nativeElement.querySelectorAll(
      '.spieltags-table .rank-pill',
    ) as NodeListOf<HTMLElement>;

    expect(Array.from(rankPills).map((pill) => pill.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
      '3',
      '5',
    ]);
    expect(rankPills[2].classList).toContain('rank-pill--bronze');
    expect(rankPills[3].classList).toContain('rank-pill--bronze');
    expect(
      Array.from(rows).every(
        (row) => !row.classList.contains('top-three'),
      ),
    ).toBeTrue();
  });

  it('should set mobile view on resize when viewport is below 768px', () => {
    spyOnProperty(window, 'innerWidth', 'get').and.returnValue(390);

    component.onWindowResize();

    expect(component.isMobileView()).toBeTrue();
  });

  it('should scroll to top on component init', () => {
    const scrollSpy = spyOn(window, 'scrollTo');

    const initFixture = TestBed.createComponent(ChampionshipDetailComponent);
    initFixture.detectChanges();

    expect(scrollSpy).toHaveBeenCalledWith(0, 0);
  });

  it('should add mobile back-row offset class when round drawer fab is visible', () => {
    component.isMobileView.set(true);
    component.rounds.set([
      createRound('r-mobile', '2026-02-10T00:00:00.000Z', '2026-02-12T00:00:00.000Z'),
    ]);
    fixture.detectChanges();

    const backRow = fixture.nativeElement.querySelector('.detail-back-row') as HTMLElement;

    expect(backRow.classList.contains('detail-back-row--mobile-offset')).toBeTrue();
  });

  it('moves the tour button before the view switcher overlaps it and keeps it below the sticky bar', async () => {
    const previousOverflowY = document.body.style.overflowY;
    // Jasmine's stylesheet sets overflow-y: scroll on body. The app scrolls the viewport.
    document.body.style.overflowY = 'visible';
    component.isMobileView.set(true);
    component.games.set(Array.from({ length: 18 }, (_, index) => ({
      ...closedGame,
      id: `finished-${index}`,
    })));
    fixture.detectChanges();

    const root = fixture.nativeElement.querySelector('.championship-detail') as HTMLElement;
    const toggle = root.querySelector('.spieltag-view-toggle') as HTMLElement;
    const anchor = root.querySelector('.spieltag-view-anchor') as HTMLElement;
    const tourButton = root.querySelector('.round-drawer-fab') as HTMLElement;
    const toggleStyle = window.getComputedStyle(toggle);
    const stickyTop = Number.parseFloat(toggleStyle.top);
    const gap = Number.parseFloat(toggleStyle.getPropertyValue('--spieltag-tour-gap'));
    const initialTourTop = stickyTop + gap;
    const initialTourBottom = initialTourTop + tourButton.offsetHeight;
    const mobileViewport = window.matchMedia('(max-width: 767px)').matches;
    const waitForObservers = () => new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    const scrollToTogglePosition = async (top: number) => {
      window.scrollTo(0, window.scrollY + anchor.getBoundingClientRect().top - top);
      await waitForObservers();
      fixture.detectChanges();
    };

    expect(window.getComputedStyle(toggle).position).toBe('sticky');
    expect(toggle.getBoundingClientRect().top).toBeGreaterThan(stickyTop);
    expect(component.tourButtonOffset()).toBe(0);

    try {
      await scrollToTogglePosition(initialTourBottom + 8);

      expect(toggle.getBoundingClientRect().top).toBeGreaterThan(initialTourBottom);
      expect(component.tourButtonOffset()).toBeGreaterThan(toggle.getBoundingClientRect().height);
      expect(tourButton.classList.contains('round-drawer-fab--shifted')).toBeTrue();
      if (mobileViewport) {
        expect(tourButton.getBoundingClientRect().top).toBeGreaterThan(toggle.getBoundingClientRect().bottom);
      }

      await scrollToTogglePosition(stickyTop + 10);

      expect(toggle.getBoundingClientRect().top).toBeGreaterThan(stickyTop);
      if (mobileViewport) {
        expect(tourButton.getBoundingClientRect().top).toBeGreaterThan(toggle.getBoundingClientRect().bottom);
      }

      const resultsSection = root.querySelector('.finished-games-section') as HTMLElement;
      const resultsOffset = resultsSection.getBoundingClientRect().top - anchor.getBoundingClientRect().top;
      const toggleWidth = toggle.getBoundingClientRect().width;
      const toggleLeft = toggle.getBoundingClientRect().left;

      await scrollToTogglePosition(stickyTop - 220);

      expect(window.getComputedStyle(toggle).position).toBe('fixed');
      expect(toggle.getBoundingClientRect().left).toBeCloseTo(toggleLeft, 0);
      expect(toggle.getBoundingClientRect().width).toBeCloseTo(toggleWidth, 0);
      expect(resultsSection.getBoundingClientRect().top - anchor.getBoundingClientRect().top).toBeCloseTo(resultsOffset, 0);
      expect(anchor.getBoundingClientRect().top).toBeLessThan(stickyTop);
      expect(toggle.getBoundingClientRect().top).toBeCloseTo(stickyTop, 0);
      expect(component.tourButtonOffset()).toBe(Math.ceil(toggle.getBoundingClientRect().height));
      expect(tourButton.style.getPropertyValue('--spieltag-tour-offset')).toBe(`${component.tourButtonOffset()}px`);
      expect(root.style.getPropertyValue('--spieltag-tour-offset')).toBe('');

      if (mobileViewport) {
        expect(tourButton.getBoundingClientRect().top).toBeGreaterThan(toggle.getBoundingClientRect().bottom);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          expect(window.getComputedStyle(tourButton).animationName).toContain('tour-button-shift');
        }
      }

      // iOS can report fractional changes in the rendered sticky position while scrolling.
      const pinnedOffset = component.tourButtonOffset();
      const measureToggle = toggle.getBoundingClientRect.bind(toggle);
      let measuredTopDelta = 0;
      spyOn(toggle, 'getBoundingClientRect').and.callFake(() => {
        const bounds = measureToggle();
        return new DOMRect(bounds.x, bounds.y + measuredTopDelta, bounds.width, bounds.height);
      });
      for (const delta of [0.5, -0.5, 0.9]) {
        measuredTopDelta = delta;
        window.dispatchEvent(new Event('scroll'));
        await waitForObservers();
        fixture.detectChanges();
        expect(component.tourButtonOffset()).toBe(pinnedOffset);
      }
      measuredTopDelta = 0;

      const allButton = toggle.querySelector('[data-testid="view-toggle-all"]') as HTMLButtonElement;
      const deepScrollPosition = window.scrollY;
      allButton.click();
      fixture.detectChanges();
      await waitForObservers();
      fixture.detectChanges();
      expect(component.selectedView()).toBe('allGames');
      expect(window.scrollY).toBeLessThan(deepScrollPosition);
      expect(anchor.getBoundingClientRect().top).toBeCloseTo(stickyTop - 1, 0);
      expect(toggle.getBoundingClientRect().top).toBeCloseTo(stickyTop, 0);

      await scrollToTogglePosition(stickyTop - 350);
      const tableButton = toggle.querySelector('[data-testid="view-toggle-table"]') as HTMLButtonElement;
      tableButton.click();
      fixture.detectChanges();
      await waitForObservers();
      fixture.detectChanges();
      expect(component.selectedView()).toBe('table');
      expect(root.querySelector('[data-testid="view-table"]')).toBeTruthy();
      expect(anchor.getBoundingClientRect().top).toBeCloseTo(stickyTop - 1, 0);
      expect(toggle.getBoundingClientRect().top).toBeCloseTo(stickyTop, 0);

      const myButton = toggle.querySelector('[data-testid="view-toggle-my"]') as HTMLButtonElement;
      myButton.click();
      fixture.detectChanges();
      await waitForObservers();
      fixture.detectChanges();
      expect(component.selectedView()).toBe('myGames');
      expect(anchor.getBoundingClientRect().top).toBeCloseTo(stickyTop - 1, 0);
      expect(toggle.getBoundingClientRect().top).toBeCloseTo(stickyTop, 0);

      await scrollToTogglePosition(stickyTop + 20);
      expect(window.getComputedStyle(toggle).position).toBe('sticky');
      expect(anchor.getBoundingClientRect().height).toBe(1);
      expect(resultsSection.getBoundingClientRect().top - anchor.getBoundingClientRect().top).toBeCloseTo(resultsOffset, 0);
      if (mobileViewport) {
        expect(tourButton.getBoundingClientRect().top).toBeGreaterThan(toggle.getBoundingClientRect().bottom);
      }

      window.scrollTo(0, 0);
      await waitForObservers();
      fixture.detectChanges();

      expect(toggle.getBoundingClientRect().top).toBeGreaterThan(stickyTop);
      expect(component.tourButtonOffset()).toBe(0);
      expect(tourButton.classList.contains('round-drawer-fab--shifted')).toBeFalse();
      if (mobileViewport) {
        expect(Number.parseFloat(window.getComputedStyle(tourButton).top)).toBeCloseTo(initialTourTop, 0);
      }
    } finally {
      window.scrollTo(0, 0);
      document.body.style.overflowY = previousOverflowY;
    }
  });

  it('should keep notTipped tips in started games map', () => {
    const startedGameTips = component.gameTips().get('g2') ?? [];

    expect(mockTipService.getTipsForGame).toHaveBeenCalledWith('g2');
    expect(startedGameTips.some((tip) => tip.outcomeType === 'notTipped')).toBeTrue();
  });

  it('should show open games tip progress in section header', () => {
    const progressBadge = fixture.nativeElement.querySelector(
      '.open-games-progress',
    ) as HTMLElement | null;

    expect(progressBadge).toBeTruthy();
    expect(progressBadge?.textContent?.replace(/\s+/g, ' ').trim()).toContain('0/1');

    component.userTips.set(
      new Map([
        [
          'g2',
          {
            gameId: 'g2',
            championshipId: 'champ-1',
            userId: 1,
            homeTeamGoals: 1,
            awayTeamGoals: 0,
            points: null,
            outcomeType: null,
          },
        ],
      ]),
    );
    fixture.detectChanges();

    const updatedProgressBadge = fixture.nativeElement.querySelector(
      '.open-games-progress',
    ) as HTMLElement | null;
    expect(updatedProgressBadge?.textContent?.replace(/\s+/g, ' ').trim()).toContain(
      '1/1',
    );
  });

  it('should show finished games progress in section header', () => {
    const progressBadge = fixture.nativeElement.querySelector(
      '.finished-games-progress',
    ) as HTMLElement | null;

    expect(progressBadge).toBeTruthy();
    expect(progressBadge?.textContent?.replace(/\s+/g, ' ').trim()).toContain('1/2');
  });

  it('should show active tour prediction progress when selected round is active', () => {
    const progressBlock = fixture.nativeElement.querySelector(
      '[data-testid="active-tour-progress"]',
    ) as HTMLElement | null;
    const progressTrack = fixture.nativeElement.querySelector(
      '.active-tour-progress__track',
    ) as HTMLElement | null;
    const progressFill = fixture.nativeElement.querySelector(
      '.active-tour-progress__fill',
    ) as HTMLElement | null;

    expect(progressBlock).toBeTruthy();
    expect(progressBlock?.textContent?.replace(/\s+/g, ' ').trim()).toContain(
      '15%',
    );
    expect(component.selectedRoundPredictionProgress()?.submittedPredictions).toBe(9);
    expect(component.selectedRoundPredictionProgress()?.totalPossiblePredictions).toBe(
      60,
    );
    expect(progressTrack?.getAttribute('aria-valuenow')).toBe('15');
    expect(progressFill?.style.width).toContain('15%');
  });

  it('should show tour prediction progress when selected round is not active', () => {
    const currentChampionship = component.championship();
    expect(currentChampionship).toBeTruthy();

    component.championship.set({
      ...currentChampionship!,
      roundPredictionProgress: [
        {
          roundId: 'r1',
          roundName: 'Runde 1',
          isRoundOpenForTips: false,
          totalUsers: 20,
          totalMatchesInRound: 3,
          totalPossiblePredictions: 60,
          submittedPredictions: 9,
          progressPercent: 15,
        },
      ],
    });
    fixture.detectChanges();

    const progressBlock = fixture.nativeElement.querySelector(
      '[data-testid="active-tour-progress"]',
    ) as HTMLElement | null;

    expect(progressBlock).toBeTruthy();
    expect(progressBlock?.textContent?.replace(/\s+/g, ' ').trim()).toContain(
      '15%',
    );
  });

  it('should render tour prediction progress inside mobile active tour block', () => {
    component.isMobileView.set(true);
    fixture.detectChanges();

    const mobileSwitcher = fixture.nativeElement.querySelector(
      '.mobile-round-switcher',
    ) as HTMLElement | null;
    const progressInMobile = mobileSwitcher?.querySelector(
      '[data-testid="active-tour-progress"]',
    ) as HTMLElement | null;

    expect(mobileSwitcher).toBeTruthy();
    expect(progressInMobile).toBeTruthy();
  });

  it('should pick active round initially when today is inside round range', () => {
    const rounds = [
      createRound('r4', '2026-02-21T00:00:00.000Z', '2026-02-22T00:00:00.000Z'),
      createRound('r1', '2026-02-04T00:00:00.000Z', '2026-02-04T00:00:00.000Z'),
      createRound('r3', '2026-02-16T00:00:00.000Z', '2026-02-20T00:00:00.000Z'),
      createRound('r2', '2026-02-06T00:00:00.000Z', '2026-02-06T00:00:00.000Z'),
    ];

    const picked = (component as any).pickInitialRound(
      rounds,
      new Date('2026-02-18T10:30:00.000Z'),
    ) as Round | null;

    expect(picked?.id).toBe('r3');
  });

  it('should pick next upcoming round when no active round exists', () => {
    const rounds = [
      createRound('r1', '2026-02-04T00:00:00.000Z', '2026-02-04T00:00:00.000Z'),
      createRound('r3', '2026-02-16T00:00:00.000Z', '2026-02-20T00:00:00.000Z'),
      createRound('r4', '2026-02-21T00:00:00.000Z', '2026-02-22T00:00:00.000Z'),
    ];

    const picked = (component as any).pickInitialRound(
      rounds,
      new Date('2026-02-10T08:00:00.000Z'),
    ) as Round | null;

    expect(picked?.id).toBe('r3');
  });

  it('should pick latest past round when no active and no upcoming round exists', () => {
    const rounds = [
      createRound('r1', '2026-02-04T00:00:00.000Z', '2026-02-04T00:00:00.000Z'),
      createRound('r2', '2026-02-06T00:00:00.000Z', '2026-02-06T00:00:00.000Z'),
      createRound('r3', '2026-02-16T00:00:00.000Z', '2026-02-20T00:00:00.000Z'),
      createRound('r4', '2026-02-21T00:00:00.000Z', '2026-02-22T00:00:00.000Z'),
    ];

    const picked = (component as any).pickInitialRound(
      rounds,
      new Date('2026-03-01T12:00:00.000Z'),
    ) as Round | null;

    expect(picked?.id).toBe('r4');
  });

  it('should treat round without endDate as one-day active round', () => {
    const rounds = [
      createRound('r1', '2026-02-12T00:00:00.000Z', null),
      createRound('r2', '2026-02-14T00:00:00.000Z', '2026-02-15T00:00:00.000Z'),
    ];

    const picked = (component as any).pickInitialRound(
      rounds,
      new Date('2026-02-12T19:15:00.000Z'),
    ) as Round | null;

    expect(picked?.id).toBe('r1');
  });

  it('should pick deterministic round for overlapping active rounds', () => {
    const rounds = [
      createRound('rA', '2026-02-16T00:00:00.000Z', '2026-02-20T00:00:00.000Z'),
      createRound('rB', '2026-02-17T00:00:00.000Z', '2026-02-18T00:00:00.000Z'),
    ];

    const picked = (component as any).pickInitialRound(
      rounds,
      new Date('2026-02-18T09:00:00.000Z'),
    ) as Round | null;

    expect(picked?.id).toBe('rB');
  });

  it('should keep deterministic tiebreaker by createdAt for identical active ranges', () => {
    const rounds = [
      createRound(
        'rOld',
        '2026-02-16T00:00:00.000Z',
        '2026-02-20T00:00:00.000Z',
        '2026-01-01T00:00:00.000Z',
      ),
      createRound(
        'rNew',
        '2026-02-16T00:00:00.000Z',
        '2026-02-20T00:00:00.000Z',
        '2026-01-05T00:00:00.000Z',
      ),
    ];

    const picked = (component as any).pickInitialRound(
      rounds,
      new Date('2026-02-17T11:00:00.000Z'),
    ) as Round | null;

    expect(picked?.id).toBe('rNew');
  });

  it('should clear selection and dependent state when rounds list is empty', () => {
    mockRoundService.getRoundsByChampionship.and.returnValue(of([]));
    component.selectedRound.set(
      createRound('existing', '2026-02-10T00:00:00.000Z', '2026-02-11T00:00:00.000Z'),
    );
    component.games.set([closedGame]);
    component.userTips.set(
      new Map([
        [
          'g1',
          {
            gameId: 'g1',
            championshipId: 'champ-1',
            userId: 1,
            homeTeamGoals: 2,
            awayTeamGoals: 1,
            points: 3,
            outcomeType: 'exact',
          },
        ],
      ]),
    );
    component.gameTips.set(new Map([['g1', []]]));

    (component as any).loadRounds();

    expect(component.selectedRound()).toBeNull();
    expect(component.games().length).toBe(0);
    expect(component.userTips().size).toBe(0);
    expect(component.gameTips().size).toBe(0);
    expect(component.isLoading()).toBeFalse();
  });

  it('should hydrate created game with team data when backend returns only team ids', () => {
    const kickoffTime = new Date('2026-02-03T12:00:00.000Z');
    const createdGame: Game = {
      id: 'g3',
      homeTeamId: 'h3',
      awayTeamId: 'a3',
      kickoffTime,
      roundId: 'r1',
      homeScore: null,
      awayScore: null,
      isClosed: false,
      createdAt: new Date('2026-02-01T00:00:00.000Z'),
    };

    mockGameService.createGame.and.returnValue(of(createdGame));
    component.teams.set([
      {
        id: 'h3',
        name: 'Arsenal',
        shortName: 'ARS',
        logoUrl: 'arsenal.png',
        origin: TeamOrigin.ENGLAND,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        id: 'a3',
        name: 'Barcelona',
        shortName: 'BAR',
        logoUrl: 'barcelona.png',
        origin: TeamOrigin.SPAIN,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);

    component.onGameDialogConfirmed({
      homeTeamId: 'h3',
      awayTeamId: 'a3',
      kickoffTime,
    });

    const addedGame = component.games().find((game) => game.id === 'g3');
    expect(addedGame?.homeTeam?.name).toBe('Arsenal');
    expect(addedGame?.awayTeam?.name).toBe('Barcelona');
  });

  it('passes only games from the selected round to the game dialog', () => {
    const otherRoundGame = {
      ...closedGame,
      id: 'other-round-game',
      roundId: 'r2',
      homeTeamId: 'other-home-team',
      awayTeamId: 'other-away-team',
    };
    component.games.set([closedGame, openGame, otherRoundGame]);
    fixture.detectChanges();

    const dialog = fixture.debugElement.query(By.directive(GameDialogComponent))
      .componentInstance as GameDialogComponent;

    expect(dialog.roundGames()).toEqual([closedGame, openGame]);
    expect(dialog.assignedTeamIds().has(closedGame.homeTeamId)).toBeTrue();
    expect(dialog.assignedTeamIds().has(otherRoundGame.homeTeamId)).toBeFalse();
  });

  it('does not open a game dialog for a round whose games have not loaded', () => {
    const pendingGames = new Subject<Game[]>();
    const nextRound = createRound('r2', '2099-01-01', null);
    mockGameService.getGamesByChampionship.and.returnValue(pendingGames);

    component.selectRound(nextRound);
    component.onAddGame();
    expect(component.roundGamesLoaded()).toBeFalse();
    expect(component.showGameDialog()).toBeFalse();
    expect(component.roundGames()).toEqual([]);

    pendingGames.next([]);
    pendingGames.complete();
    component.onAddGame();

    expect(component.roundGamesLoaded()).toBeTrue();
    expect(component.showGameDialog()).toBeTrue();
  });

  it('waits for the championship elimination data before allowing a new game', () => {
    const championship = component.championship();
    component.championship.set(null);
    component.onAddGame();
    expect(component.showGameDialog()).toBeFalse();

    component.championship.set(championship);
    component.onAddGame();
    expect(component.showGameDialog()).toBeTrue();
  });

  it('prevents another game submission while a game is being saved and reserves the teams when it completes', () => {
    const pendingGame = new Subject<Game>();
    const newGame = { ...openGame, id: 'new-game', homeTeamId: 'new-home', awayTeamId: 'new-away' };
    mockGameService.createGame.and.returnValue(pendingGame);
    mockGameService.createGame.calls.reset();

    component.onAddGame();
    component.onGameDialogConfirmed(newGame);
    component.onGameDialogConfirmed(newGame);
    expect(mockGameService.createGame).toHaveBeenCalledTimes(1);
    expect(component.savingGame()).toBeTrue();

    component.onGameDialogCancelled();
    component.onAddGame();
    expect(component.showGameDialog()).toBeFalse();

    pendingGame.next(newGame);
    pendingGame.complete();
    expect(component.savingGame()).toBeFalse();
    fixture.detectChanges();
    const dialog = fixture.debugElement.query(By.directive(GameDialogComponent))
      .componentInstance as GameDialogComponent;
    expect(dialog.assignedTeamIds().has(newGame.homeTeamId)).toBeTrue();
    expect(dialog.assignedTeamIds().has(newGame.awayTeamId)).toBeTrue();
  });

  it('updates team assignments even when a subsequent result request fails', () => {
    const updatedGame = { ...closedGame, homeTeamId: 'replacement-team' };
    mockGameService.updateGame.and.returnValue(of(updatedGame));
    mockGameService.updateGameResult.and.returnValue(throwError(() => new Error('result update failed')));

    component.onEditGame(closedGame);
    component.onGameDialogConfirmed(updatedGame);

    expect(component.savingGame()).toBeFalse();
    expect(component.roundGames().find((match) => match.id === closedGame.id)?.homeTeamId)
      .toBe('replacement-team');
  });

  it('should not open round edit dialog for non-admin', () => {
    mockPersistingService.currentUser.set({
      ...mockPersistingService.currentUser(),
      role: 'user',
    });

    component.onEditRound();

    expect(component.showRoundDialog()).toBeFalse();
    expect(component.roundInDialog()).toBeNull();
  });

  it('should update selected round from round dialog confirmation in edit mode', () => {
    mockPersistingService.currentUser.set({
      ...mockPersistingService.currentUser(),
      role: 'admin',
    });

    const selected = component.selectedRound();
    expect(selected).toBeTruthy();

    component.onEditRound();
    component.onRoundDialogConfirmed({
      name: 'Runde 1 korrigiert',
      startDate: new Date('2026-02-01T00:00:00.000Z'),
      endDate: new Date('2026-02-04T00:00:00.000Z'),
    });

    expect(mockRoundService.updateRound).toHaveBeenCalled();
    expect(component.selectedRound()?.name).toBe('Runde 1 korrigiert');
    expect(component.showRoundDialog()).toBeFalse();
  });

  it('should delete selected round from round dialog and clear games', () => {
    mockPersistingService.currentUser.set({
      ...mockPersistingService.currentUser(),
      role: 'admin',
    });

    component.onEditRound();
    component.onRoundDialogDeleted();

    expect(mockRoundService.deleteRound).toHaveBeenCalled();
    expect(component.rounds().length).toBe(0);
    expect(component.selectedRound()).toBeNull();
    expect(component.games().length).toBe(0);
  });

  it('should blur focused drawer element before closing round drawer', () => {
    component.isMobileView.set(true);
    component.rounds.set([
      createRound('r-mobile', '2026-02-10T00:00:00.000Z', '2026-02-12T00:00:00.000Z'),
    ]);
    fixture.detectChanges();

    component.openRoundDrawer();
    fixture.detectChanges();

    const drawerItem = fixture.nativeElement.querySelector(
      '.round-drawer-item',
    ) as HTMLButtonElement;
    const blurSpy = spyOn(drawerItem, 'blur').and.callThrough();

    drawerItem.focus();
    component.closeRoundDrawer();

    expect(blurSpy).toHaveBeenCalled();
  });
});
