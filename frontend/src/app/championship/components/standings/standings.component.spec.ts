import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import { StandingsComponent } from './standings.component';
import { ChampionshipService } from '../../../dashboard/services/championship.service';
import { RankingService } from '../../services/ranking.service';
import { PersistingService } from '../../../auth/services/persisisting.service';

describe('StandingsComponent', () => {
  let component: StandingsComponent;
  let fixture: ComponentFixture<StandingsComponent>;

  const mockChampionshipService = {
    getPrizeFund: jasmine.createSpy('getPrizeFund').and.returnValue(
      of({
        entryFeeMinorUnits: '10000',
        prizeFundRule: {
          tieMode: 'share_equal_points',
          prizeAmountsMinorUnits: ['0', '0', '0'],
        },
      }),
    ),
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
        }),
      ),
  };

  const mockRankingService = {
    getStandings: jasmine.createSpy('getStandings').and.returnValue(
      of({
        evaluatedBonusRules: [{ id: 'b-1', name: 'Meister' }],
        bonusColumns: [
          {
            key: 'b-1:finalist',
            ruleId: 'b-1',
            subrule: 'finalist',
            label: 'Meister (Finalist)',
          },
          {
            key: 'b-1:champion',
            ruleId: 'b-1',
            subrule: 'champion',
            label: 'Meister (Champion)',
          },
        ],
        standings: [
          {
            id: 's-2',
            userId: 2,
            championshipId: 'champ-1',
            rank: 2,
            exactHits: 1,
            goalDiffHits: 1,
            tendencyHits: 2,
            missedTips: 1,
            totalPoints: 6,
            gamePoints: 5,
            bonusPoints: 1,
            bonusPointsByRule: { 'b-1': 1 },
            bonusPointsByColumn: { 'b-1:finalist': 0, 'b-1:champion': 1 },
            updatedAt: new Date('2026-02-01T13:00:00.000Z'),
            user: { id: 2, username: 'Alice', email: 'alice@test.com' },
          },
          {
            id: 's-1',
            userId: 1,
            championshipId: 'champ-1',
            rank: 1,
            exactHits: 2,
            goalDiffHits: 1,
            tendencyHits: 2,
            missedTips: 0,
            totalPoints: 10,
            gamePoints: 8,
            bonusPoints: 2,
            bonusPointsByRule: { 'b-1': 2 },
            bonusPointsByColumn: { 'b-1:finalist': 1, 'b-1:champion': 2 },
            updatedAt: new Date('2026-02-01T13:00:00.000Z'),
            user: { id: 1, username: 'Richi', email: 'richi@test.com' },
          },
        ],
      }),
    ),
  };

  const navigateSpy = jasmine.createSpy('navigate');
  const mockDialog = { open: jasmine.createSpy('open') };

  const mockPersistingService = {
    currentUser: signal({
      id: 1,
      username: 'Richi',
      email: 'richi@test.com',
      role: 'user',
      image: null,
      token: 'token',
    }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StandingsComponent, TranslateModule.forRoot()],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 'champ-1' }),
            },
          },
        },
        {
          provide: Router,
          useValue: {
            navigate: navigateSpy,
          },
        },
        { provide: ChampionshipService, useValue: mockChampionshipService },
        { provide: RankingService, useValue: mockRankingService },
        { provide: PersistingService, useValue: mockPersistingService },
        { provide: MatDialog, useValue: mockDialog },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setDefaultLang('de');
    translate.setTranslation(
      'de',
      {
        championship: {
          standings: {
            headers: {
              total: 'Gesamt',
              gamePoints: 'Punkte (Spiele)',
            },
          },
        },
      },
      true,
    );
    await firstValueFrom(translate.use('de'));

    fixture = TestBed.createComponent(StandingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render migrated standings header and table', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('ui-page-header')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('.standings-table'),
    ).toBeTruthy();
  });

  it('refreshes standings when the app is resumed', () => {
    spyOnProperty(document, 'visibilityState', 'get').and.returnValue('visible');
    spyOnProperty(window.navigator, 'onLine', 'get').and.returnValue(true);
    const calls = mockRankingService.getStandings.calls.count();

    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));

    expect(mockRankingService.getStandings.calls.count()).toBe(calls + 1);
    expect(component.selectedView()).toBe('standings');
    expect(component.isLoading()).toBeFalse();
  });

  it('does not expose the prize toggle for public championships', () => {
    expect(
      fixture.nativeElement.querySelector('.standings-mode-toggle'),
    ).toBeNull();
  });

  it('does not render a kicker above either standings title', () => {
    expect(
      fixture.nativeElement.querySelector('.ui-page-header__kicker'),
    ).toBeNull();
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
    });
    component.setView('winners');
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.ui-page-header__kicker'),
    ).toBeNull();
  });

  it('places the informational note after the winners table', () => {
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
    });
    component.setView('winners');
    fixture.detectChanges();
    const table = fixture.nativeElement.querySelector(
      'app-prize-fund-table',
    ) as HTMLElement;
    const note = fixture.nativeElement.querySelector(
      '.prize-fund-note',
    ) as HTMLElement;
    expect(table.compareDocumentPosition(note)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('spaces the projected content blocks inside the card', () => {
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
    });
    component.setView('winners');
    fixture.detectChanges();
    const toggle = fixture.nativeElement.querySelector(
      '.standings-mode-toggle',
    ) as HTMLElement;
    const layout = getComputedStyle(toggle.parentElement!);
    expect(layout.display).toBe('flex');
    expect(layout.flexDirection).toBe('column');
    expect(parseFloat(layout.rowGap)).toBeGreaterThanOrEqual(16);
  });

  it('loads current standings and configuration when toggling to private winners', () => {
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
      createdByUserId: '99',
    });
    fixture.detectChanges();
    const calls = mockRankingService.getStandings.calls.count();
    const toggle = fixture.nativeElement.querySelectorAll(
      '.standings-mode-toggle button',
    )[1] as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();
    expect(mockRankingService.getStandings.calls.count()).toBe(calls + 1);
    expect(mockChampionshipService.getPrizeFund).toHaveBeenCalledWith(
      'champ-1',
    );
    expect(
      fixture.nativeElement.querySelectorAll('.prize-winners-table tbody tr')
        .length,
    ).toBe(2);
    expect(
      fixture.nativeElement.querySelector('.prize-edit-button'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.prize-winners-table')?.textContent,
    ).toContain('Richi');
    component.setView('standings');
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.standings-table'),
    ).toBeTruthy();
  });

  it('allows owner, admin and super-admin to edit the private configuration', () => {
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
      createdByUserId: '1',
    });
    expect(component.canManagePrizeFund()).toBeTrue();
    component.championship.set({
      ...component.championship()!,
      createdByUserId: '99',
    });
    for (const role of ['admin', 'super_admin']) {
      mockPersistingService.currentUser.set({
        ...mockPersistingService.currentUser(),
        role,
      });
      expect(component.canManagePrizeFund()).toBeTrue();
    }
    mockPersistingService.currentUser.set({
      ...mockPersistingService.currentUser(),
      role: 'user',
    });
  });

  it('shows an error for failed configuration loads and keeps the toggle usable', () => {
    mockChampionshipService.getPrizeFund.and.returnValue(
      throwError(() => new Error('failed')),
    );
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
    });
    component.setView('winners');
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.prize-fund-error'),
    ).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('.standings-mode-toggle'),
    ).toBeTruthy();
    mockChampionshipService.getPrizeFund.and.returnValue(
      of({
        entryFeeMinorUnits: '10000',
        prizeFundRule: {
          tieMode: 'share_equal_points',
          prizeAmountsMinorUnits: ['0', '0', '0'],
        },
      }),
    );
  });

  it('reloads configuration and changed participants after saving but not after canceling', () => {
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
      createdByUserId: '1',
    });
    component.setView('winners');
    const originalStandings = component.standings();
    let closed = new Subject<unknown>();
    mockDialog.open.and.returnValue({ afterClosed: () => closed });
    const calls = mockChampionshipService.getPrizeFund.calls.count();
    component.editPrizeFund();
    closed.next(undefined);
    closed.complete();
    expect(mockChampionshipService.getPrizeFund.calls.count()).toBe(calls);

    closed = new Subject<unknown>();
    const configuration = {
      entryFeeMinorUnits: '20000',
      prizeFundRule: {
        tieMode: 'tie_breakers',
        prizeAmountsMinorUnits: ['10000', '5000'],
      },
    };
    mockChampionshipService.getPrizeFund.and.returnValue(of(configuration));
    mockRankingService.getStandings.and.returnValue(
      of({ bonusColumns: [], standings: [originalStandings[0]] }),
    );
    component.editPrizeFund();
    closed.next(configuration);
    fixture.detectChanges();
    expect(mockChampionshipService.getPrizeFund.calls.count()).toBe(calls + 1);
    expect(component.prizeConfiguration()?.entryFeeMinorUnits).toBe('20000');
    expect(component.prizeConfiguration()?.prizeFundRule.tieMode).toBe(
      'tie_breakers',
    );
    expect(component.prizeFund()?.totalMinorUnits).toBe(20000n);
    expect(component.prizeFund()?.winners[0].username).toBe('Alice');
    closed.complete();
    mockChampionshipService.getPrizeFund.and.returnValue(
      of({
        entryFeeMinorUnits: '10000',
        prizeFundRule: {
          tieMode: 'share_equal_points',
          prizeAmountsMinorUnits: ['0', '0', '0'],
        },
      }),
    );
    mockRankingService.getStandings.and.returnValue(
      of({
        bonusColumns: [
          {
            key: 'b-1:finalist',
            ruleId: 'b-1',
            subrule: 'finalist',
            label: 'Meister (Finalist)',
          },
          {
            key: 'b-1:champion',
            ruleId: 'b-1',
            subrule: 'champion',
            label: 'Meister (Champion)',
          },
        ],
        standings: originalStandings,
      }),
    );
  });

  it('shows a loading state and cancels outstanding requests when returning to standings', () => {
    const pending = new Subject<never>();
    mockChampionshipService.getPrizeFund.and.returnValue(pending);
    component.championship.set({
      ...component.championship()!,
      isPublic: false,
    });
    component.setView('winners');
    fixture.detectChanges();
    expect(component.isPrizeLoading()).toBeTrue();
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeTruthy();
    component.setView('standings');
    expect(pending.observed).toBeFalse();
    expect(component.isPrizeLoading()).toBeFalse();
    mockChampionshipService.getPrizeFund.and.returnValue(
      of({
        entryFeeMinorUnits: '10000',
        prizeFundRule: {
          tieMode: 'share_equal_points',
          prizeAmountsMinorUnits: ['0', '0', '0'],
        },
      }),
    );
  });

  it('should keep current user highlighted and show total column', () => {
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);

    const firstRow = rows[0] as HTMLElement;
    expect(firstRow.classList.contains('current-user')).toBeTrue();
    expect(firstRow.textContent).toContain('Richi');

    const headerCells = fixture.nativeElement.querySelectorAll('thead th');
    const headerText = Array.from(headerCells)
      .map((cell) => (cell as HTMLElement).textContent ?? '')
      .join(' ');
    expect(headerText).toContain('Gesamt');
  });

  it('should render bonus standings inside a horizontal scroll region', () => {
    const tableWrapper = fixture.nativeElement.querySelector(
      '.standings-table-wrapper',
    ) as HTMLElement;
    const table = fixture.nativeElement.querySelector(
      '.standings-table',
    ) as HTMLTableElement;

    expect(tableWrapper.classList).toContain(
      'standings-table-wrapper--scrollable',
    );
    expect(tableWrapper.getAttribute('tabindex')).toBe('0');
    expect(table.classList).toContain('standings-table--with-bonus');
  });

  it('should render champion finalist bonus column labels with compact subrule suffixes', () => {
    const bonusHeaders = fixture.nativeElement.querySelectorAll(
      'th.bonus-col',
    ) as NodeListOf<HTMLTableCellElement>;

    expect(bonusHeaders[0].textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Meister (FN)',
    );
    expect(bonusHeaders[0].getAttribute('title')).toBe('Meister (Finalist)');
    expect(bonusHeaders[1].textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Meister (CH)',
    );
    expect(bonusHeaders[1].getAttribute('title')).toBe('Meister (Champion)');
  });

  it('should render champion finalist suffixes as separate header lines', () => {
    const bonusHeaders = fixture.nativeElement.querySelectorAll(
      'th.bonus-col',
    ) as NodeListOf<HTMLTableCellElement>;

    expect(
      bonusHeaders[0]
        .querySelector('.standings-header-label__suffix')
        ?.textContent?.trim(),
    ).toBe('(FN)');
    expect(
      bonusHeaders[1]
        .querySelector('.standings-header-label__suffix')
        ?.textContent?.trim(),
    ).toBe('(CH)');
  });

  it('should render the game points column label without bracketed suffixes', () => {
    const pointsHeader = fixture.nativeElement.querySelector(
      'th.points-col',
    ) as HTMLTableCellElement;

    expect(pointsHeader.textContent?.trim()).toBe('Punkte');
  });

  it('should use distinct row colors per medal rank and the same color for ties', () => {
    const template = component.standings()[0];
    component.standings.set([
      {
        ...template,
        id: 's-1',
        userId: 1,
        rank: 1,
        totalPoints: 120,
        user: { id: 1, username: 'Anna', email: 'anna@test.com' },
      },
      {
        ...template,
        id: 's-2',
        userId: 2,
        rank: 2,
        totalPoints: 115,
        user: { id: 2, username: 'Ben', email: 'ben@test.com' },
      },
      {
        ...template,
        id: 's-3',
        userId: 3,
        rank: 3,
        totalPoints: 110,
        user: { id: 3, username: 'Clara', email: 'clara@test.com' },
      },
      {
        ...template,
        id: 's-4',
        userId: 4,
        rank: 3,
        totalPoints: 110,
        user: { id: 4, username: 'Dora', email: 'dora@test.com' },
      },
      {
        ...template,
        id: 's-5',
        userId: 5,
        rank: 5,
        totalPoints: 100,
        user: { id: 5, username: 'Emil', email: 'emil@test.com' },
      },
    ]);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(
      'tbody tr',
    ) as NodeListOf<HTMLElement>;
    const rankPills = fixture.nativeElement.querySelectorAll(
      '.rank-pill',
    ) as NodeListOf<HTMLElement>;

    expect(
      Array.from(rankPills).map((pill) => pill.textContent?.trim()),
    ).toEqual(['1', '2', '3', '3', '5']);
    expect(rankPills[2].classList).toContain('rank-pill--bronze');
    expect(rankPills[3].classList).toContain('rank-pill--bronze');
    expect(rows[0].classList).toContain('place-first');
    expect(rows[1].classList).toContain('place-second');
    expect(rows[2].classList).toContain('place-third');
    expect(rows[3].classList).toContain('place-third');
    expect(rows[4].classList).not.toContain('place-first');
    expect(rows[4].classList).not.toContain('place-second');
    expect(rows[4].classList).not.toContain('place-third');

    const rowColors = Array.from(rows).map(
      (row) => getComputedStyle(row).backgroundColor,
    );
    const firstPlaceUsername = rows[0].querySelector(
      '.username-text',
    ) as HTMLElement;
    const firstPlacePoints = rows[0].querySelector('td.points') as HTMLElement;
    const firstPlaceTotalPoints = rows[0].querySelector(
      'td.total-points',
    ) as HTMLElement;

    expect(rowColors[0]).toBe('rgba(16, 185, 129, 0.2)');
    expect(rowColors[1]).toBe('rgba(16, 185, 129, 0.1)');
    expect(rowColors[2]).toBe('rgba(16, 185, 129, 0.05)');
    expect(rowColors[2]).toBe(rowColors[3]);
    expect(getComputedStyle(firstPlaceUsername).color).toBe('rgb(15, 23, 42)');
    expect(getComputedStyle(firstPlacePoints).color).toBe('rgb(51, 65, 85)');
    expect(getComputedStyle(firstPlaceTotalPoints).color).toBe(
      'rgb(15, 95, 76)',
    );
    expect(getComputedStyle(rankPills[0]).color).toBe('rgb(146, 64, 14)');
  });

  it('should provide darker hover feedback for each medal rank', () => {
    const styleRules = Array.from(document.styleSheets).flatMap((styleSheet) =>
      Array.from(styleSheet.cssRules),
    );
    const hoverBackground = (placeClass: string): string | undefined =>
      styleRules
        .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
        .find(
          (rule) =>
            rule.selectorText.includes(`tr.${placeClass}`) &&
            rule.selectorText.includes(':hover'),
        )
        ?.style.getPropertyValue('background');

    expect(hoverBackground('place-first')).toBe('rgba(16, 185, 129, 0.28)');
    expect(hoverBackground('place-second')).toBe('rgba(16, 185, 129, 0.18)');
    expect(hoverBackground('place-third')).toBe('rgba(16, 185, 129, 0.1)');
  });

  it('should navigate back when header back button is clicked', () => {
    const backButton = fixture.nativeElement.querySelector(
      '.ui-page-header__back button',
    ) as HTMLButtonElement;

    backButton.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/championship', 'champ-1']);
  });
});
