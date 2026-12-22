import {
  afterNextRender,
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  NgZone,
  signal,
  DestroyRef,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, forkJoin, map, merge, Observable, of, Subscription, switchMap, tap } from 'rxjs';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Championship } from '../dashboard/types/championship.interface';
import { Round, CreateRoundDto } from './types/round.interface';
import {
  Game,
  CreateGameDto,
  UpdateGameDto,
  UpdateGameResultDto,
} from './types/game.interface';
import { Tip, CreateTipDto } from './types/tip.interface';
import { Team } from '../teams/types/team.interface';
import { ChampionshipService } from '../dashboard/services/championship.service';
import { RoundService } from './services/round.service';
import { GameService } from './services/game.service';
import { TipService } from './services/tip.service';
import { RankingService } from './services/ranking.service';
import { Ranking } from './types/ranking.interface';
import { PersistingService } from '../auth/services/persisisting.service';
import { AppRefreshService } from '../shared/services/app-refresh.service';
import { GameCardComponent } from './components/game-card/game-card.component';
import { RoundDialogComponent } from './components/round-dialog/round-dialog.component';
import { GameDialogComponent } from './components/game-dialog/game-dialog.component';
import { ConfirmationDialogComponent } from '../shared/components/confirmation-dialog/confirmation-dialog.component';
import { BonusPickFormComponent } from '../bonus/components/bonus-pick-form/bonus-pick-form.component';
import { BonusService } from '../bonus/services/bonus.service';
import { FinishedGamesMyViewComponent } from './components/finished-games-my-view/finished-games-my-view.component';
import { FinishedGamesAllViewComponent } from './components/finished-games-all-view/finished-games-all-view.component';
import { SpieltagsRankingTableComponent } from './components/spieltags-ranking-table/spieltags-ranking-table.component';
import {
  RankingParticipant,
  SpieltagViewMode,
  buildMyFinishedEntries,
  buildSpieltagRankingRows,
  groupGamesByDate,
  isFinishedGame,
} from './utils/spieltag-views.util';
import {
  UI_ICONS,
  UiBadgeComponent,
  UiButtonComponent,
  UiLoaderComponent,
} from '../ui-lib/public-api';

interface RoundGameData {
  games: Game[];
  userTips: Map<string, Tip>;
  gameTips: Map<string, Tip[]>;
}

interface FixedViewToggleLayout {
  left: number;
  width: number;
  spacerHeight: number;
}

@Component({
  selector: 'app-championship-detail',
  imports: [
    UiLoaderComponent,
    CommonModule,
    LucideAngularModule,
    RouterModule,
    TranslateModule,
    GameCardComponent,
    RoundDialogComponent,
    GameDialogComponent,
    ConfirmationDialogComponent,
    BonusPickFormComponent,
    FinishedGamesMyViewComponent,
    FinishedGamesAllViewComponent,
    SpieltagsRankingTableComponent,
    UiButtonComponent,
    UiBadgeComponent,
  ],
  templateUrl: './championship-detail.component.html',
  styleUrl: './championship-detail.component.scss',
})
export class ChampionshipDetailComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly championshipService = inject(ChampionshipService);
  private readonly roundService = inject(RoundService);
  private readonly gameService = inject(GameService);
  private readonly tipService = inject(TipService);
  private readonly rankingService = inject(RankingService);
  private readonly persistingService = inject(PersistingService);
  private readonly bonusService = inject(BonusService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly zone = inject(NgZone);
  private roundRequest: Subscription | null = null;
  private refreshRequest: Subscription | null = null;
  private readonly loadedRoundId = signal<string | null>(null);
  private readonly viewToggle =
    viewChild<ElementRef<HTMLElement>>('viewToggle');
  private readonly viewToggleAnchor =
    viewChild<ElementRef<HTMLElement>>('viewToggleAnchor');
  private readonly roundDrawerButton =
    viewChild<ElementRef<HTMLButtonElement>>('roundDrawerButton');
  private viewToggleObserver: IntersectionObserver | null = null;
  private viewToggleResizeObserver: ResizeObserver | null = null;
  private viewToggleScrollCleanup: (() => void) | null = null;

  championship = signal<Championship | null>(null);
  rounds = signal<Round[]>([]);
  selectedRound = signal<Round | null>(null);
  games = signal<Game[]>([]);
  teams = signal<Team[]>([]);
  userTips = signal<Map<string, Tip>>(new Map());
  gameTips = signal<Map<string, Tip[]>>(new Map());
  isLoading = signal(true);
  error = signal<string | null>(null);

  showRoundDialog = signal(false);
  roundInDialog = signal<Round | null>(null);
  showGameDialog = signal(false);
  readonly savingGame = signal(false);
  selectedGame = signal<Game | null>(null);
  showDeleteConfirm = signal(false);
  gameToDelete = signal<string | null>(null);
  isMobileView = signal(false);
  isBonusExpanded = signal(true);
  hasActiveBonusRules = signal(false);
  selectedView = signal<SpieltagViewMode>('myGames');
  rankingParticipants = signal<RankingParticipant[]>([]);
  isRoundDrawerOpen = signal(false);
  roundDrawerDragOffset = signal(0);
  readonly tourButtonOffset = signal(0);
  readonly fixedViewToggle = signal<FixedViewToggleLayout | null>(null, {
    equal: (previous, next) =>
      previous?.left === next?.left &&
      previous?.width === next?.width &&
      previous?.spacerHeight === next?.spacerHeight,
  });

  isDrawerDragging = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private isBodyScrollLockedByDrawer = false;

  readonly currentUser = this.persistingService.currentUser;
  readonly isAdmin = computed(() => ['admin', 'super_admin'].includes(this.currentUser()?.role ?? ''));
  readonly icons = UI_ICONS;
  readonly eliminatedTeamIds = computed(
    () => this.championship()?.eliminatedTeamIds ?? [],
  );
  readonly roundGames = computed(() => {
    const roundId = this.selectedRound()?.id;
    return this.games().filter((game) => game.roundId === roundId);
  });
  readonly roundGamesLoaded = computed(() => {
    const round = this.selectedRound();
    return round !== null && this.loadedRoundId() === round.id;
  });
  readonly canConfigureGame = computed(() =>
    this.championship() !== null && this.roundGamesLoaded() && !this.savingGame(),
  );

  readonly finishedGames = computed(() =>
    this.games()
      .filter((game) => isFinishedGame(game))
      .sort(
        (a, b) =>
          new Date(a.kickoffTime).getTime() - new Date(b.kickoffTime).getTime(),
      ),
  );

  readonly openGames = computed(() =>
    this.games()
      .filter((game) => !isFinishedGame(game))
      .sort(
        (a, b) =>
          new Date(a.kickoffTime).getTime() - new Date(b.kickoffTime).getTime(),
      ),
  );

  readonly finishedGamesGroupedByDate = computed(() =>
    groupGamesByDate(this.finishedGames()),
  );

  readonly openGamesGroupedByDate = computed(() =>
    groupGamesByDate(this.openGames()),
  );

  readonly myFinishedEntries = computed(() =>
    buildMyFinishedEntries(this.finishedGames(), this.userTips()),
  );

  readonly spieltagRankingRows = computed(() =>
    buildSpieltagRankingRows(
      this.finishedGames(),
      this.gameTips(),
      this.rankingParticipants(),
    ),
  );

  readonly tippedOpenGamesCount = computed(() =>
    this.openGames().reduce((count, game) => {
      const tip = this.userTips().get(game.id);
      const hasSubmittedTip =
        tip !== undefined &&
        tip.homeTeamGoals !== null &&
        tip.awayTeamGoals !== null;
      return hasSubmittedTip ? count + 1 : count;
    }, 0),
  );

  readonly selectedRoundPredictionProgress = computed(() => {
    const championship = this.championship();
    const round = this.selectedRound();

    if (!championship || !round) {
      return null;
    }

    const allRoundProgress = championship.roundPredictionProgress ?? [];
    return (
      allRoundProgress.find((progress) => progress.roundId === round.id) ?? null
    );
  });

  readonly showSelectedRoundPredictionProgress = computed(() => {
    const progress = this.selectedRoundPredictionProgress();
    return progress !== null;
  });

  readonly roundDialogInitialData = computed<CreateRoundDto | null>(() => {
    const round = this.roundInDialog();
    if (!round) {
      return null;
    }

    return {
      name: round.name,
      startDate: new Date(round.startDate),
      endDate: round.endDate ? new Date(round.endDate) : undefined,
    };
  });

  championshipId = '';

  constructor() {
    this.resetScrollPositionOnEntry();
    this.updateViewportState();
    effect(() => this.observeViewToggle());

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/dashboard']);
      return;
    }

    this.championshipId = id;
    this.loadChampionship();
    this.loadRounds();
    this.loadTeams();
    this.loadActiveBonusRulesAvailability();
    this.loadRankingParticipants();
    this.route.queryParamMap?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const requested = this.rounds().find(round => round.id === params.get('roundId'));
      if (requested && requested.id !== this.selectedRound()?.id) this.selectRound(requested);
    });
    inject(AppRefreshService).resumed$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refreshCurrentRound());
  }

  private resetScrollPositionOnEntry(): void {
    if (typeof window === 'undefined') {
      return;
    }

    window.scrollTo(0, 0);
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateViewportState();
    this.observeViewToggle();
  }

  @HostListener('document:keydown', ['$event'])
  onRoundDrawerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.isRoundDrawerOpen()) {
      this.closeRoundDrawer();
    }
  }

  private updateViewportState(): void {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const wasMobile = this.isMobileView();
    this.isMobileView.set(isMobile);
    if (wasMobile !== isMobile) {
      this.isBonusExpanded.set(!isMobile);
      if (!isMobile) {
        this.closeRoundDrawer();
      }
    }
  }

  private observeViewToggle(): void {
    this.disconnectViewToggleObservers();
    const toggle = this.viewToggle()?.nativeElement;
    const anchor = this.viewToggleAnchor()?.nativeElement;
    const tourButton = this.roundDrawerButton()?.nativeElement;
    if (!this.isMobileView() || !toggle || !anchor || !tourButton) {
      this.tourButtonOffset.set(0);
      this.fixedViewToggle.set(null);
      return;
    }

    const toggleStyle = window.getComputedStyle(toggle);
    const stickyTop = Number.parseFloat(toggleStyle.top);
    const gap = Number.parseFloat(toggleStyle.getPropertyValue('--spieltag-tour-gap'));
    if (!Number.isFinite(stickyTop) || !Number.isFinite(gap)) {
      this.tourButtonOffset.set(0);
      this.fixedViewToggle.set(null);
      return;
    }

    const approachBuffer = 16;
    const toggleMarginBottom = Number.parseFloat(toggleStyle.marginBottom) || 0;
    const results = toggle.parentElement;
    const getApproachTop = () =>
      stickyTop + gap + tourButton.offsetHeight + approachBuffer;
    let active = true;
    const updateOffset = () => {
      if (!active) return;
      const toggleHeight = toggle.getBoundingClientRect().height;
      const anchorBounds = anchor.getBoundingClientRect();
      const resultsBottom = results?.getBoundingClientRect().bottom ?? Infinity;
      const fixed =
        anchorBounds.top <= stickyTop &&
        resultsBottom - toggleMarginBottom >= stickyTop + toggleHeight;

      // Native sticky positioning can jitter during iOS scrolling. Keep the bar fixed
      // once it reaches the header and reserve its original space in the document.
      this.fixedViewToggle.set(fixed ? {
        left: anchorBounds.left,
        width: anchorBounds.width,
        spacerHeight: toggleHeight + toggleMarginBottom,
      } : null);

      const toggleBottom = Math.min(
        Math.max(anchorBounds.top, stickyTop) + toggleHeight,
        resultsBottom - toggleMarginBottom,
      );
      const toggleTop = toggleBottom - toggleHeight;
      const shouldMove = toggleTop <= getApproachTop() && toggleBottom > stickyTop;
      this.tourButtonOffset.set(
        shouldMove ? Math.ceil(toggleBottom - stickyTop) : 0,
      );
    };

    this.zone.runOutsideAngular(() => {
      let scrollFrame: number | null = null;
      const onScroll = () => {
        if (scrollFrame !== null) return;
        scrollFrame = window.requestAnimationFrame(() => {
          scrollFrame = null;
          updateOffset();
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      this.viewToggleScrollCleanup = () => {
        active = false;
        window.removeEventListener('scroll', onScroll);
        if (scrollFrame !== null) window.cancelAnimationFrame(scrollFrame);
      };

      this.viewToggleObserver = new IntersectionObserver(updateOffset, {
        rootMargin: `-${getApproachTop()}px 0px 0px 0px`,
        threshold: [0, 1],
      });
      this.viewToggleObserver.observe(anchor);
      this.viewToggleObserver.observe(toggle);

      this.viewToggleResizeObserver = new ResizeObserver(() => {
        if (!active) return;
        if (Number.parseFloat(window.getComputedStyle(toggle).top) !== stickyTop) {
          this.observeViewToggle();
          return;
        }
        updateOffset();
      });
      this.viewToggleResizeObserver.observe(toggle);
      this.viewToggleResizeObserver.observe(tourButton);
      if (toggle.parentElement) {
        this.viewToggleResizeObserver.observe(toggle.parentElement);
      }
    });
    updateOffset();
  }

  private disconnectViewToggleObservers(): void {
    this.viewToggleScrollCleanup?.();
    this.viewToggleObserver?.disconnect();
    this.viewToggleResizeObserver?.disconnect();
    this.viewToggleScrollCleanup = null;
    this.viewToggleObserver = null;
    this.viewToggleResizeObserver = null;
  }

  openRoundDrawer(): void {
    if (!this.isMobileView()) {
      return;
    }

    this.roundDrawerDragOffset.set(0);
    this.isDrawerDragging = false;
    this.isRoundDrawerOpen.set(true);
    this.setBodyScrollLocked(true);
  }

  closeRoundDrawer(): void {
    if (typeof document !== 'undefined') {
      const activeElement = document.activeElement as HTMLElement | null;
      if (activeElement?.closest('#mobile-round-drawer')) {
        activeElement.blur();
      }
    }

    this.roundDrawerDragOffset.set(0);
    this.isDrawerDragging = false;
    this.isRoundDrawerOpen.set(false);
    this.setBodyScrollLocked(false);
  }

  toggleRoundDrawer(): void {
    if (this.isRoundDrawerOpen()) {
      this.closeRoundDrawer();
      return;
    }

    this.openRoundDrawer();
  }

  onRoundDrawerBackdropClick(): void {
    this.closeRoundDrawer();
  }

  selectRoundFromDrawer(round: Round): void {
    this.selectRound(round);
    this.closeRoundDrawer();
  }

  onDrawerTouchStart(event: TouchEvent): void {
    if (!this.isRoundDrawerOpen()) {
      return;
    }

    const touch = event.touches[0];
    if (!touch) {
      return;
    }

    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.roundDrawerDragOffset.set(0);
    this.isDrawerDragging = true;
  }

  onDrawerTouchMove(event: TouchEvent): void {
    if (!this.isDrawerDragging || !this.isRoundDrawerOpen()) {
      return;
    }

    const touch = event.touches[0];
    if (!touch) {
      return;
    }

    const deltaX = touch.clientX - this.touchStartX;
    const deltaY = touch.clientY - this.touchStartY;

    if (Math.abs(deltaY) > Math.abs(deltaX)) {
      return;
    }

    if (deltaX >= 0) {
      this.roundDrawerDragOffset.set(0);
      return;
    }

    event.preventDefault();
    const maxOffset = this.getRoundDrawerWidthPx();
    this.roundDrawerDragOffset.set(Math.min(Math.abs(deltaX), maxOffset));
  }

  onDrawerTouchEnd(): void {
    if (!this.isDrawerDragging) {
      return;
    }

    const currentOffset = this.roundDrawerDragOffset();
    const closeThreshold = Math.max(72, this.getRoundDrawerWidthPx() * 0.25);
    this.isDrawerDragging = false;

    if (currentOffset >= closeThreshold) {
      this.closeRoundDrawer();
      return;
    }

    this.roundDrawerDragOffset.set(0);
  }

  getRoundDrawerTransform(): string {
    if (!this.isRoundDrawerOpen()) {
      return 'translateX(-100%)';
    }

    const offset = Math.max(0, this.roundDrawerDragOffset());
    return `translateX(-${offset}px)`;
  }

  ngOnDestroy(): void {
    this.disconnectViewToggleObservers();
    this.setBodyScrollLocked(false);
  }

  private loadTeams() {
    this.championshipService
      .getChampionshipTeams(this.championshipId)
      .subscribe({
        next: (data) => {
          this.teams.set(data);
          const hydratedGames = this.hydrateGamesWithTeams(this.games(), data);
          this.games.set(hydratedGames);
        },
        error: () => {
          this.error.set(
            this.translate.instant('championship.detail.errors.loadTeams'),
          );
        },
      });
  }

  private loadActiveBonusRulesAvailability(): void {
    this.bonusService.getActiveBonusRules(this.championshipId).subscribe({
      next: (rules) => {
        this.hasActiveBonusRules.set(rules.length > 0);
      },
      error: () => {
        this.hasActiveBonusRules.set(false);
      },
    });
  }

  private loadChampionship() {
    this.championshipService
      .getChampionshipById(this.championshipId)
      .subscribe({
        next: (data) => {
          this.championship.set(data);
        },
        error: () => {
          this.error.set(
            this.translate.instant(
              'championship.detail.errors.loadChampionship',
            ),
          );
          this.isLoading.set(false);
        },
      });
  }

  private loadRounds() {
    this.roundService.getRoundsByChampionship(this.championshipId).subscribe({
      next: (data) => {
        this.rounds.set(data);
        const requestedRoundId = this.route.snapshot.queryParamMap?.get('roundId');
        const initialRound = data.find(round => round.id === requestedRoundId) ?? this.pickInitialRound(data);
        if (initialRound) {
          this.selectRound(initialRound);
        } else {
          this.roundRequest?.unsubscribe();
          this.selectedRound.set(null);
          this.loadedRoundId.set(null);
          this.games.set([]);
          this.userTips.set(new Map());
          this.gameTips.set(new Map());
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set(
          this.translate.instant('championship.detail.errors.loadRounds'),
        );
        this.isLoading.set(false);
      },
    });
  }

  selectRound(round: Round) {
    this.refreshRequest?.unsubscribe();
    if (this.selectedRound()?.id !== round.id && this.showGameDialog()) {
      this.onGameDialogCancelled();
    }
    this.selectedRound.set(round);
    this.loadGames(round.id);
  }

  toggleBonusSection(): void {
    this.isBonusExpanded.update((value) => !value);
  }

  setSelectedView(mode: SpieltagViewMode): void {
    this.selectedView.set(mode);
    afterNextRender({
      write: () => {
        this.viewToggleAnchor()?.nativeElement.scrollIntoView({
          behavior: 'instant',
          block: 'start',
        });
      },
    }, { injector: this.injector });
  }

  private loadGames(roundId: string) {
    this.roundRequest?.unsubscribe();
    this.loadedRoundId.set(null);
    this.roundRequest = this.gameService
      .getGamesByChampionship(this.championshipId, { roundId })
      .pipe(
        switchMap((games) => {
          this.games.set(this.sortGames(games));
          this.loadedRoundId.set(roundId);

          const userTips = this.getUserTips().pipe(
            tap((tips) => this.userTips.set(tips)),
            catchError(() => EMPTY),
          );
          const gameTips = this.getStartedGames(games).map((game) =>
            this.tipService.getTipsForGame(game.id).pipe(
              tap((tips) => {
                this.gameTips.update((current) => new Map(current).set(game.id, tips));
              }),
              catchError(() => EMPTY),
            ),
          );
          return merge(userTips, ...gameTips);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        error: () => {
          this.error.set(
            this.translate.instant('championship.detail.errors.loadGames'),
          );
        },
      });
  }

  private refreshCurrentRound(): void {
    if (
      this.isLoading() ||
      this.roundRequest?.closed === false ||
      this.refreshRequest?.closed === false ||
      this.savingGame() ||
      this.showGameDialog() ||
      this.showRoundDialog() ||
      this.showDeleteConfirm()
    ) {
      return;
    }

    this.refreshRequest = forkJoin({
      championship: this.championshipService.getChampionshipById(this.championshipId),
      rounds: this.roundService.getRoundsByChampionship(this.championshipId),
      rankings: this.rankingService.getRankingByChampionship(this.championshipId),
    })
      .pipe(
        switchMap(({ championship, rounds, rankings }) => {
          const selectedRound =
            rounds.find((round) => round.id === this.selectedRound()?.id) ??
            this.pickInitialRound(rounds);
          const data = selectedRound
            ? this.getRoundGameData(selectedRound.id)
            : of<RoundGameData>({
                games: [],
                userTips: new Map(),
                gameTips: new Map(),
              });

          return data.pipe(
            map((gameData) => ({ championship, rounds, rankings, selectedRound, gameData })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ championship, rounds, rankings, selectedRound, gameData }) => {
          this.championship.set(championship);
          this.rounds.set(rounds);
          this.selectedRound.set(selectedRound);
          this.rankingParticipants.set(this.mapRankingParticipants(rankings));
          this.setRoundGameData(gameData);
          this.loadedRoundId.set(selectedRound?.id ?? null);
          this.error.set(null);
        },
        error: () => {},
      });
  }

  private getRoundGameData(roundId: string): Observable<RoundGameData> {
    return this.gameService
      .getGamesByChampionship(this.championshipId, { roundId })
      .pipe(
        switchMap((games) => {
          const gameTipRequests = this.getStartedGames(games).map((game) =>
            this.tipService.getTipsForGame(game.id).pipe(
              map((tips) => [game.id, tips] as const),
            ),
          );

          return forkJoin({
            games: of(games),
            userTips: this.getUserTips(),
            gameTips: gameTipRequests.length > 0
              ? forkJoin(gameTipRequests).pipe(map((entries) => new Map(entries)))
              : of(new Map<string, Tip[]>()),
          });
        }),
      );
  }

  private getStartedGames(games: Game[]): Game[] {
    const now = new Date();
    return games.filter((game) => game.isClosed || new Date(game.kickoffTime) <= now);
  }

  private sortGames(games: Game[]): Game[] {
    return this.hydrateGamesWithTeams(games).slice().sort(
      (a, b) => new Date(a.kickoffTime).getTime() - new Date(b.kickoffTime).getTime(),
    );
  }

  private setRoundGameData(data: RoundGameData): void {
    this.games.set(this.sortGames(data.games));
    this.userTips.set(data.userTips);
    this.gameTips.set(data.gameTips);
  }

  private getUserTips(): Observable<Map<string, Tip>> {
    const userId = this.currentUser()?.id;
    if (!userId) return of(new Map());

    return this.tipService
      .getUserTipsForChampionship(userId.toString(), this.championshipId)
      .pipe(map((tips) => new Map(tips.map((tip) => [tip.gameId, tip]))));
  }

  private loadUserTips() {
    this.getUserTips()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tips) => this.userTips.set(tips),
        error: () => {},
      });
  }

  private loadRankingParticipants(): void {
    this.rankingService
      .getRankingByChampionship(this.championshipId)
      .subscribe({
        next: (rankings) => {
          this.rankingParticipants.set(this.mapRankingParticipants(rankings));
        },
        error: () => {
          this.rankingParticipants.set([]);
        },
      });
  }

  private mapRankingParticipants(rankings: Ranking[]): RankingParticipant[] {
    const participants = new Map<number, RankingParticipant>();
    for (const ranking of rankings) {
      if (!participants.has(ranking.userId)) {
        participants.set(ranking.userId, {
          userId: ranking.userId,
          username: ranking.user.username,
        });
      }
    }
    return Array.from(participants.values());
  }

  onTipChanged(tip: CreateTipDto) {
    this.refreshRequest?.unsubscribe();
    this.tipService.createOrUpdateTip(tip).subscribe({
      next: (savedTip) => {
        this.refreshRequest?.unsubscribe();
        const currentTips = this.userTips();
        currentTips.set(tip.gameId, savedTip);
        this.userTips.set(new Map(currentTips));
      },
      error: () => {
        this.error.set(
          this.translate.instant('championship.detail.errors.saveTip'),
        );
      },
    });
  }

  onCreateRound() {
    this.refreshRequest?.unsubscribe();
    this.roundInDialog.set(null);
    this.showRoundDialog.set(true);
  }

  onEditRound(): void {
    if (!this.isAdmin()) {
      return;
    }

    const round = this.selectedRound();
    if (!round) {
      return;
    }

    this.refreshRequest?.unsubscribe();
    this.roundInDialog.set(round);
    this.showRoundDialog.set(true);
  }

  onRoundDialogConfirmed(dto: CreateRoundDto) {
    this.refreshRequest?.unsubscribe();
    const roundToEdit = this.roundInDialog();

    if (roundToEdit) {
      if (!this.isAdmin()) {
        this.showRoundDialog.set(false);
        this.roundInDialog.set(null);
        return;
      }

      this.roundService.updateRound(roundToEdit.id, dto).subscribe({
        next: (updatedRound) => {
          const updatedRounds = this.rounds().map((round) =>
            round.id === updatedRound.id ? updatedRound : round,
          );
          this.rounds.set(updatedRounds);

          if (this.selectedRound()?.id === updatedRound.id) {
            this.selectRound(updatedRound);
          }

          this.showRoundDialog.set(false);
          this.roundInDialog.set(null);
        },
        error: () => {
          this.error.set(
            this.translate.instant('championship.detail.errors.updateRound'),
          );
          this.showRoundDialog.set(false);
          this.roundInDialog.set(null);
        },
      });
      return;
    }

    this.roundService.createRound(this.championshipId, dto).subscribe({
      next: (round) => {
        const currentRounds = this.rounds();
        this.rounds.set([...currentRounds, round]);
        this.showRoundDialog.set(false);
        this.roundInDialog.set(null);
      },
      error: () => {
        this.error.set(
          this.translate.instant('championship.detail.errors.createRound'),
        );
        this.showRoundDialog.set(false);
        this.roundInDialog.set(null);
      },
    });
  }

  onRoundDialogDeleted(): void {
    this.refreshRequest?.unsubscribe();
    const roundToDelete = this.roundInDialog();
    if (!roundToDelete) {
      this.showRoundDialog.set(false);
      return;
    }

    if (!this.isAdmin()) {
      this.showRoundDialog.set(false);
      this.roundInDialog.set(null);
      return;
    }

    this.roundService.deleteRound(roundToDelete.id).subscribe({
      next: () => {
        const remainingRounds = this.rounds().filter(
          (round) => round.id !== roundToDelete.id,
        );
        this.rounds.set(remainingRounds);

        if (this.selectedRound()?.id === roundToDelete.id) {
          const nextRound =
            remainingRounds.length > 0
              ? remainingRounds[remainingRounds.length - 1]
              : null;
          this.selectedRound.set(nextRound);

          if (nextRound) {
            this.loadGames(nextRound.id);
          } else {
            this.roundRequest?.unsubscribe();
            this.loadedRoundId.set(null);
            this.games.set([]);
            this.userTips.set(new Map());
            this.gameTips.set(new Map());
          }
        }

        this.showRoundDialog.set(false);
        this.roundInDialog.set(null);
      },
      error: () => {
        this.error.set(
          this.translate.instant('championship.detail.errors.deleteRound'),
        );
        this.showRoundDialog.set(false);
        this.roundInDialog.set(null);
      },
    });
  }

  onRoundDialogCancelled() {
    this.showRoundDialog.set(false);
    this.roundInDialog.set(null);
  }

  onAddGame() {
    if (!this.canConfigureGame()) return;
    this.refreshRequest?.unsubscribe();
    this.selectedGame.set(null);
    this.showGameDialog.set(true);
  }

  onGameDialogConfirmed(dto: any) {
    const round = this.selectedRound();
    if (!round || !this.canConfigureGame()) return;
    this.refreshRequest?.unsubscribe();
    this.savingGame.set(true);

    const gameId = this.selectedGame()?.id;

    if (gameId) {
      // Update existing game: First update game data, then update result
      const gameDto: UpdateGameDto = {
        homeTeamId: dto.homeTeamId,
        awayTeamId: dto.awayTeamId,
        kickoffTime: dto.kickoffTime,
      };

      this.gameService.updateGame(gameId, gameDto).subscribe({
        next: (updatedGame) => {
          this.replaceRoundGame(updatedGame);
          // Now update the result
          const resultDto: UpdateGameResultDto = {
            homeScore: dto.homeScore ?? 0,
            awayScore: dto.awayScore ?? 0,
            isClosed: dto.isClosed ?? false,
          };

          this.gameService.updateGameResult(gameId, resultDto).subscribe({
            next: (finalGame) => {
              this.replaceRoundGame(finalGame);

              this.loadUserTips();

              if (
                finalGame.isClosed ||
                new Date(finalGame.kickoffTime) <= new Date()
              ) {
                this.tipService.getTipsForGame(gameId).subscribe({
                  next: (tips) => {
                    const currentTips = this.gameTips();
                    currentTips.set(gameId, tips);
                    this.gameTips.set(new Map(currentTips));
                  },
                });
              }

              this.showGameDialog.set(false);
              this.selectedGame.set(null);
              this.savingGame.set(false);
            },
            error: () => {
              this.error.set(
                this.translate.instant(
                  'championship.detail.errors.updateResult',
                ),
              );
              this.showGameDialog.set(false);
              this.savingGame.set(false);
            },
          });
        },
        error: () => {
          this.error.set(
            this.translate.instant('championship.detail.errors.updateGame'),
          );
          this.showGameDialog.set(false);
          this.savingGame.set(false);
        },
      });
    } else {
      // Create new game
      this.gameService.createGame(round.id, dto as CreateGameDto).subscribe({
        next: (game) => {
          if (this.selectedRound()?.id === round.id) {
            if (this.roundGamesLoaded()) {
              const games = this.games().filter((existing) => existing.id !== game.id);
              this.games.set(this.sortGames([...games, game]));
            } else {
              this.loadGames(round.id);
            }
          }
          this.showGameDialog.set(false);
          this.savingGame.set(false);
        },
        error: () => {
          this.error.set(
            this.translate.instant('championship.detail.errors.createGame'),
          );
          this.showGameDialog.set(false);
          this.savingGame.set(false);
        },
      });
    }
  }

  private replaceRoundGame(updatedGame: Game): void {
    const games = this.games();
    if (games.some((game) => game.id === updatedGame.id)) {
      this.games.set(this.sortGames(
        games.map((game) => game.id === updatedGame.id ? updatedGame : game),
      ));
    }
  }

  onGameDialogCancelled() {
    this.showGameDialog.set(false);
    this.selectedGame.set(null);
  }

  onEditGame(game: Game) {
    if (
      !this.canConfigureGame() ||
      game.roundId !== this.selectedRound()?.id
    ) return;
    this.refreshRequest?.unsubscribe();
    this.selectedGame.set(game);
    this.showGameDialog.set(true);
  }

  onDeleteGameClick(gameId: string) {
    this.refreshRequest?.unsubscribe();
    this.gameToDelete.set(gameId);
    this.showDeleteConfirm.set(true);
  }

  onDeleteGameConfirmed() {
    const gameId = this.gameToDelete();
    if (!gameId) return;
    this.refreshRequest?.unsubscribe();

    this.gameService.deleteGame(gameId).subscribe({
      next: () => {
        const currentGames = this.games();
        this.games.set(currentGames.filter((g) => g.id !== gameId));
        this.showDeleteConfirm.set(false);
        this.gameToDelete.set(null);
      },
      error: () => {
        this.error.set(
          this.translate.instant('championship.detail.errors.deleteGame'),
        );
        this.showDeleteConfirm.set(false);
        this.gameToDelete.set(null);
      },
    });
  }

  onDeleteGameCancelled() {
    this.showDeleteConfirm.set(false);
    this.gameToDelete.set(null);
  }

  formatRoundDate(round: Round): string {
    const startDate = new Date(round.startDate);
    const start = this.formatDate(startDate);

    if (round.endDate) {
      const endDate = new Date(round.endDate);
      const end = this.formatDate(endDate);
      return `${start} - ${end}`;
    }

    return start;
  }

  formatGameDateHeader(date: Date): string {
    const locale = this.translate.currentLang === 'de' ? 'de-DE' : 'uk-UA';
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  private formatDate(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
  }

  private pickInitialRound(rounds: Round[], today = new Date()): Round | null {
    if (rounds.length === 0) {
      return null;
    }

    const todayDayTime = this.startOfLocalDay(today).getTime();
    const normalized = rounds.map((round) => {
      const range = this.normalizeRoundRange(round);
      return {
        round,
        startTime: range.start.getTime(),
        endTime: range.end.getTime(),
        createdAtTime: this.toTime(round.createdAt),
      };
    });

    const active = normalized
      .filter(
        (entry) =>
          entry.startTime <= todayDayTime && todayDayTime <= entry.endTime,
      )
      .sort(
        (a, b) =>
          b.startTime - a.startTime ||
          b.endTime - a.endTime ||
          b.createdAtTime - a.createdAtTime,
      );
    if (active.length > 0) {
      return active[0]?.round ?? null;
    }

    const upcoming = normalized
      .filter((entry) => entry.startTime > todayDayTime)
      .sort(
        (a, b) =>
          a.startTime - b.startTime ||
          a.endTime - b.endTime ||
          a.createdAtTime - b.createdAtTime,
      );
    if (upcoming.length > 0) {
      return upcoming[0]?.round ?? null;
    }

    const past = normalized
      .filter((entry) => entry.endTime < todayDayTime)
      .sort(
        (a, b) =>
          b.endTime - a.endTime ||
          b.startTime - a.startTime ||
          b.createdAtTime - a.createdAtTime,
      );
    return past[0]?.round ?? null;
  }

  private normalizeRoundRange(round: Round): { start: Date; end: Date } {
    const startDate = this.startOfLocalDay(round.startDate);
    const resolvedEndDate = round.endDate ?? round.startDate;
    const endDate = this.endOfLocalDay(resolvedEndDate);

    if (endDate.getTime() < startDate.getTime()) {
      return {
        start: startDate,
        end: this.endOfLocalDay(startDate),
      };
    }

    return {
      start: startDate,
      end: endDate,
    };
  }

  private startOfLocalDay(date: Date): Date {
    const parsedDate = new Date(date);
    return new Date(
      parsedDate.getFullYear(),
      parsedDate.getMonth(),
      parsedDate.getDate(),
      0,
      0,
      0,
      0,
    );
  }

  private endOfLocalDay(date: Date): Date {
    const parsedDate = new Date(date);
    return new Date(
      parsedDate.getFullYear(),
      parsedDate.getMonth(),
      parsedDate.getDate(),
      23,
      59,
      59,
      999,
    );
  }

  private toTime(value: Date): number {
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
  }

  private hydrateGamesWithTeams(games: Game[], teams = this.teams()): Game[] {
    if (games.length === 0 || teams.length === 0) {
      return games;
    }

    const teamById = new Map(teams.map((team) => [team.id, team]));
    return games.map((game) => this.hydrateGameWithTeams(game, teamById));
  }

  private hydrateGameWithTeams(
    game: Game,
    teamById = new Map(this.teams().map((team) => [team.id, team])),
  ): Game {
    const homeTeam = game.homeTeam ?? teamById.get(game.homeTeamId);
    const awayTeam = game.awayTeam ?? teamById.get(game.awayTeamId);

    if (!homeTeam && !awayTeam) {
      return game;
    }

    return {
      ...game,
      homeTeam: homeTeam ?? game.homeTeam,
      awayTeam: awayTeam ?? game.awayTeam,
    };
  }

  private setBodyScrollLocked(locked: boolean): void {
    if (typeof document === 'undefined') {
      return;
    }

    const countKey = 'dialogScrollLockCount';
    const scrollYKey = 'dialogScrollLockScrollY';
    const bodyOverflowKey = 'dialogScrollLockBodyOverflow';
    const bodyPositionKey = 'dialogScrollLockBodyPosition';
    const bodyTopKey = 'dialogScrollLockBodyTop';
    const bodyWidthKey = 'dialogScrollLockBodyWidth';
    const htmlOverflowKey = 'dialogScrollLockHtmlOverflow';
    const currentCount = Number.parseInt(
      document.body.dataset[countKey] ?? '0',
      10,
    );

    if (locked) {
      if (this.isBodyScrollLockedByDrawer) {
        return;
      }

      if (currentCount === 0) {
        const scrollY =
          typeof window !== 'undefined'
            ? window.scrollY || window.pageYOffset || 0
            : 0;
        document.body.dataset[scrollYKey] = String(scrollY);
        document.body.dataset[bodyOverflowKey] = document.body.style.overflow;
        document.body.dataset[bodyPositionKey] = document.body.style.position;
        document.body.dataset[bodyTopKey] = document.body.style.top;
        document.body.dataset[bodyWidthKey] = document.body.style.width;
        document.body.dataset[htmlOverflowKey] =
          document.documentElement.style.overflow;
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
        document.body.style.position = 'fixed';
        document.body.style.top = `-${scrollY}px`;
        document.body.style.width = '100%';
      }

      document.body.dataset[countKey] = String(currentCount + 1);
      this.isBodyScrollLockedByDrawer = true;
      return;
    }

    if (!this.isBodyScrollLockedByDrawer) {
      return;
    }

    const nextCount = Math.max(0, currentCount - 1);
    document.body.dataset[countKey] = String(nextCount);
    this.isBodyScrollLockedByDrawer = false;

    if (nextCount === 0) {
      const scrollY = Number.parseInt(
        document.body.dataset[scrollYKey] ?? '0',
        10,
      );
      document.body.style.overflow =
        document.body.dataset[bodyOverflowKey] ?? '';
      document.body.style.position =
        document.body.dataset[bodyPositionKey] ?? '';
      document.body.style.top = document.body.dataset[bodyTopKey] ?? '';
      document.body.style.width = document.body.dataset[bodyWidthKey] ?? '';
      document.documentElement.style.overflow =
        document.body.dataset[htmlOverflowKey] ?? '';
      if (typeof window !== 'undefined') {
        window.scrollTo(0, Number.isNaN(scrollY) ? 0 : scrollY);
      }
      delete document.body.dataset[scrollYKey];
      delete document.body.dataset[bodyOverflowKey];
      delete document.body.dataset[bodyPositionKey];
      delete document.body.dataset[bodyTopKey];
      delete document.body.dataset[bodyWidthKey];
      delete document.body.dataset[htmlOverflowKey];
      delete document.body.dataset[countKey];
    }
  }

  private getRoundDrawerWidthPx(): number {
    if (typeof window === 'undefined') {
      return 260;
    }

    const viewportWidth = window.innerWidth;
    const preferredWidth = viewportWidth * 0.7;
    return Math.min(380, Math.max(260, preferredWidth));
  }

  onBackClick(): void {
    this.router.navigate(['/dashboard']);
  }
}
