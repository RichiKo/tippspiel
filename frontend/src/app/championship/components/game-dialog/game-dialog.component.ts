import {
  Component,
  computed,
  output,
  input,
  effect,
  OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import {
  CreateGameDto,
  UpdateGameDto,
  UpdateGameResultDto,
  Game,
} from '../../types/game.interface';
import { Team } from '../../../teams/types/team.interface';
import { MaterialModule } from '../../../material.module';
import { RoundNotificationActionComponent } from '../../../notifications/components/round-notification-action/round-notification-action.component';

type TeamSide = 'home' | 'away';

@Component({
  selector: 'app-game-dialog',
  imports: [CommonModule, FormsModule, TranslateModule, MaterialModule, RoundNotificationActionComponent],
  template: `
    <div class="dialog-overlay" *ngIf="visible()" (click)="onCancel()">
      <div class="dialog-content" (click)="$event.stopPropagation()">
        <h2>
          {{
            gameId()
              ? ('championship.dialogs.game.titleEdit' | translate)
              : ('championship.dialogs.game.titleCreate' | translate)
          }}
        </h2>

        <form (ngSubmit)="onSubmit()">
          <div class="form-field">
            <label>{{
              'championship.dialogs.game.homeTeamLabel' | translate
            }}</label>
            <mat-form-field appearance="outline" class="select-field">
              <mat-select
                [(ngModel)]="homeTeamId"
                name="homeTeamId"
                panelClass="game-dialog-team-select-panel"
                required
              >
                <mat-option [value]="''">
                  {{ 'championship.dialogs.game.selectTeamOption' | translate }}
                </mat-option>
                @for (team of getTeamOptions('home'); track team.id) {
                  <mat-option
                    [value]="team.id"
                    [disabled]="isTeamDisabled(team.id, 'home')"
                  >
                    {{ team.name }}
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>

          <div class="form-field">
            <label>{{
              'championship.dialogs.game.awayTeamLabel' | translate
            }}</label>
            <mat-form-field appearance="outline" class="select-field">
              <mat-select
                [(ngModel)]="awayTeamId"
                name="awayTeamId"
                panelClass="game-dialog-team-select-panel"
                required
              >
                <mat-option [value]="''">
                  {{ 'championship.dialogs.game.selectTeamOption' | translate }}
                </mat-option>
                @for (team of getTeamOptions('away'); track team.id) {
                  <mat-option
                    [value]="team.id"
                    [disabled]="isTeamDisabled(team.id, 'away')"
                  >
                    {{ team.name }}
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>

          <div class="form-field">
            <label>{{
              'championship.dialogs.game.kickoffLabel' | translate
            }}</label>
            <div class="form-row kickoff-row">
              <mat-form-field appearance="outline" class="select-field">
                <input
                  matInput
                  [matDatepicker]="kickoffDatepicker"
                  [(ngModel)]="kickoffDate"
                  name="kickoffDate"
                  required
                />
                <mat-datepicker-toggle
                  matSuffix
                  [for]="kickoffDatepicker"
                ></mat-datepicker-toggle>
                <mat-datepicker #kickoffDatepicker></mat-datepicker>
              </mat-form-field>

              <mat-form-field appearance="outline" class="select-field">
                <input
                  matInput
                  [matTimepicker]="kickoffTimepicker"
                  [(ngModel)]="kickoffTime"
                  name="kickoffTime"
                  required
                />
                <mat-timepicker-toggle
                  matSuffix
                  [for]="kickoffTimepicker"
                ></mat-timepicker-toggle>
                <mat-timepicker #kickoffTimepicker interval="15m"></mat-timepicker>
              </mat-form-field>
            </div>
          </div>

          @if (gameId()) {
            <div class="form-section">
              <h3>
                {{ 'championship.dialogs.game.resultSection' | translate }}
              </h3>

              <div class="result-score-row">
                <div class="result-team result-team--home">
                  @if (getSelectedHomeTeam(); as homeTeam) {
                    <img [src]="homeTeam.logoUrl" [alt]="homeTeam.name" />
                    <span>{{ homeTeam.name }}</span>
                  } @else {
                    <span>{{
                      'championship.dialogs.game.homeTeamLabel' | translate
                    }}</span>
                  }
                </div>

                <div class="result-score-editor">
                  <input
                    #homeScoreInput
                    type="tel"
                    [value]="homeScore ?? ''"
                    (input)="onHomeScoreChange($event, awayScoreInput)"
                    (focus)="selectInputValue($event)"
                    name="homeScore"
                    min="0"
                    max="9"
                    maxlength="1"
                    inputmode="numeric"
                    pattern="[0-9]*"
                    enterkeyhint="done"
                    autocomplete="off"
                  />

                  <span class="result-score-separator" aria-hidden="true">:</span>

                  <input
                    #awayScoreInput
                    type="tel"
                    [value]="awayScore ?? ''"
                    (input)="onAwayScoreChange($event)"
                    (keydown)="onAwayScoreKeydown($event, homeScoreInput)"
                    (focus)="selectInputValue($event)"
                    name="awayScore"
                    min="0"
                    max="9"
                    maxlength="1"
                    inputmode="numeric"
                    pattern="[0-9]*"
                    enterkeyhint="done"
                    autocomplete="off"
                  />
                </div>

                <div class="result-team result-team--away">
                  @if (getSelectedAwayTeam(); as awayTeam) {
                    <img [src]="awayTeam.logoUrl" [alt]="awayTeam.name" />
                    <span>{{ awayTeam.name }}</span>
                  } @else {
                    <span>{{
                      'championship.dialogs.game.awayTeamLabel' | translate
                    }}</span>
                  }
                </div>
              </div>

              <div class="form-field checkbox-field">
                <label>
                  <input
                    type="checkbox"
                    [(ngModel)]="isClosed"
                    name="isClosed"
                  />
                  {{ 'championship.dialogs.game.closedLabel' | translate }}
                </label>
              </div>
            </div>
          }

          <div class="dialog-actions">
            <button type="button" class="cancel-btn" (click)="onCancel()">
              {{ 'common.cancel' | translate }}
            </button>
            <button type="submit" class="submit-btn" [disabled]="!isValid()">
              {{
                gameId()
                  ? ('championship.dialogs.game.update' | translate)
                  : ('championship.dialogs.game.create' | translate)
              }}
            </button>
          </div>
        </form>
        @if (gameData()?.roundId) {
          <app-round-notification-action
            [roundId]="gameData()?.roundId"
            type="round_results"
            [visible]="visible()"
          />
        }
      </div>
    </div>
  `,
  styles: [
    `
      .dialog-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000;
      }

      .dialog-content {
        background: white;
        padding: 2rem;
        border-radius: 8px;
        width: min(
          680px,
          calc(
            100vw - max(20px, env(safe-area-inset-left, 0px)) -
              max(20px, env(safe-area-inset-right, 0px))
          )
        );
        max-width: 90vw;
        max-height: 90vh;
        overflow-y: auto;

        h2 {
          margin: 0 0 1.5rem 0;
        }

        h3 {
          margin: 1.5rem 0 1rem 0;
          font-size: 1.1rem;
          color: #666;
        }

        .form-section {
          border-top: 1px solid #e0e0e0;
          padding-top: 1rem;
        }

        .form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
        }

        .result-score-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          align-items: center;
          gap: 0.85rem;
          margin-bottom: 1rem;
        }

        .result-team {
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.45rem;
          text-align: center;
          color: #0f172a;
          font-size: 0.9rem;
          font-weight: 700;
          line-height: 1.15;
        }

        .result-team img {
          width: 44px;
          height: 44px;
          object-fit: contain;
        }

        .result-team span {
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .result-score-editor {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
        }

        .result-score-separator {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 48px;
          color: #64748b;
          font-size: 1.45rem;
          font-weight: 800;
          line-height: 1;
        }

        .form-field {
          margin-bottom: 1.5rem;

          label {
            display: block;
            margin-bottom: 0.5rem;
            font-weight: 500;
          }

          input:not([matInput]) {
            width: 100%;
            padding: 0.75rem;
            border: 1px solid #e0e0e0;
            border-radius: 4px;
            font-size: 1rem;

            &:focus {
              outline: none;
              border-color: #1976d2;
            }
          }

          .select-field {
            width: 100%;
            margin-bottom: 0;

            ::ng-deep .mat-mdc-text-field-wrapper {
              background: #fff;
            }

            ::ng-deep .mat-mdc-form-field-subscript-wrapper {
              display: none;
            }
          }

          &.checkbox-field {
            label {
              display: flex;
              align-items: center;
              gap: 0.5rem;
              cursor: pointer;

              input[type='checkbox'] {
                width: auto;
                cursor: pointer;
              }
            }
          }
        }

        .result-score-editor input {
          width: 58px;
          min-height: 48px;
          padding: 0.45rem;
          text-align: center;
          font-size: 1.35rem;
          font-weight: 700;
          background: #f8fbfd;
          border-color: #cfd8e1;
          border-radius: 10px;
        }

        .dialog-actions {
          display: flex;
          gap: 1rem;
          justify-content: flex-end;
          margin-top: 2rem;

          button {
            padding: 0.75rem 1.5rem;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 1rem;

            &.cancel-btn {
              background: #e0e0e0;
              color: #333;

              &:hover {
                background: #d0d0d0;
              }
            }

            &.submit-btn {
              background: #1976d2;
              color: white;

              &:hover:not(:disabled) {
                background: #1565c0;
              }

              &:disabled {
                background: #bdbdbd;
                cursor: not-allowed;
              }
            }
          }
        }
      }

      @media (max-width: 767px) {
        .dialog-overlay {
          align-items: center;
          padding-left: max(8px, env(safe-area-inset-left, 0px));
          padding-right: max(8px, env(safe-area-inset-right, 0px));
          padding-top: max(8px, env(safe-area-inset-top, 0px));
          padding-bottom: max(8px, env(safe-area-inset-bottom, 0px));
        }

        .dialog-content {
          width: 100%;
          max-width: none;
          max-height: min(86dvh, 720px);
          border-radius: 14px;
          padding: 1rem;
        }

        .dialog-content .form-row {
          grid-template-columns: 1fr;
        }

        .dialog-content .form-field input:not([matInput]) {
          min-height: 44px;
          font-size: 16px;
        }

        .dialog-content .form-field input[matInput] {
          font-size: 16px;
        }

        .dialog-content .result-score-row {
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          gap: 0.65rem;
        }

        .dialog-content .result-team {
          font-size: 0.82rem;
        }

        .dialog-content .result-team img {
          width: 40px;
          height: 40px;
        }

        .dialog-content .result-score-editor {
          gap: 0.35rem;
        }

        .dialog-content .result-score-editor input {
          width: 54px;
          min-height: 50px;
          padding: 0.35rem;
          font-size: 1.5rem;
        }

        .dialog-content .result-score-separator {
          min-height: 50px;
        }

        .dialog-content .dialog-actions {
          flex-direction: column-reverse;
        }

        .dialog-content .dialog-actions button {
          width: 100%;
          min-height: 44px;
        }
      }
    `,
  ],
})
export class GameDialogComponent implements OnDestroy {
  visible = input<boolean>(false);
  gameId = input<string | null>(null);
  gameData = input<Game | null>(null);
  teams = input<Team[]>([]);
  eliminatedTeamIds = input<string[]>([]);
  roundGames = input<Game[]>([]);
  saving = input(false);

  private readonly eliminatedTeams = computed(() => new Set(this.eliminatedTeamIds()));
  readonly assignedTeamIds = computed(() => {
    const currentGameId = this.gameData()?.id ?? this.gameId();
    return new Set(
      this.roundGames()
        .filter((game) => game.id !== currentGameId)
        .flatMap((game) => [game.homeTeamId, game.awayTeamId]),
    );
  });

  readonly sortedTeams = computed(() =>
    [...this.teams()].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    ),
  );

  confirmed = output<CreateGameDto | UpdateGameDto | UpdateGameResultDto>();
  cancelled = output<void>();

  homeTeamId = '';
  awayTeamId = '';
  kickoffDate: Date | null = null;
  kickoffTime: Date | null = null;
  homeScore: number | null = null;
  awayScore: number | null = null;
  isClosed = false;
  private isBodyScrollLockedByInstance = false;

  constructor() {
    effect(() => {
      this.setBodyScrollLocked(this.visible());
    });

    effect(() => {
      if (!this.visible()) return;
      const game = this.gameData();
      if (game) {
        this.homeTeamId = game.homeTeamId;
        this.awayTeamId = game.awayTeamId;
        const kickoff = new Date(game.kickoffTime);
        this.kickoffDate = kickoff;
        this.kickoffTime = kickoff;
        this.homeScore = game.homeScore;
        this.awayScore = game.awayScore;
        this.isClosed = game.isClosed;
      } else {
        this.reset();
      }
    });
  }

  ngOnDestroy(): void {
    this.setBodyScrollLocked(false);
  }

  isValid(): boolean {
    if (
      this.saving() ||
      !this.homeTeamId ||
      !this.awayTeamId ||
      !this.kickoffDate ||
      !this.kickoffTime ||
      this.homeTeamId === this.awayTeamId
    ) {
      return false;
    }

    const game = this.gameData();
    // Keep an existing lineup valid when only the result is being corrected.
    if (
      game?.homeTeamId === this.homeTeamId &&
      game.awayTeamId === this.awayTeamId
    ) {
      return true;
    }

    return (
      !this.isTeamDisabled(this.homeTeamId, 'home') &&
      !this.isTeamDisabled(this.awayTeamId, 'away') &&
      this.sortedTeams().some((team) => team.id === this.homeTeamId) &&
      this.sortedTeams().some((team) => team.id === this.awayTeamId)
    );
  }

  getTeamOptions(side: TeamSide): Team[] {
    return this.sortedTeams()
      .filter((team) =>
        !this.eliminatedTeams().has(team.id) || this.isRetainedTeam(team.id, side),
      )
      .sort((a, b) =>
        Number(this.isTeamDisabled(a.id, side)) - Number(this.isTeamDisabled(b.id, side)),
      );
  }

  isTeamDisabled(teamId: string, side: TeamSide): boolean {
    const opposingTeamId = side === 'home' ? this.awayTeamId : this.homeTeamId;
    return (
      teamId === opposingTeamId || this.assignedTeamIds().has(teamId) ||
      (this.eliminatedTeams().has(teamId) && !this.isRetainedTeam(teamId, side))
    );
  }

  private isRetainedTeam(teamId: string, side: TeamSide): boolean {
    const originalGame = this.gameData();
    const originalTeamId = side === 'home' ? originalGame?.homeTeamId : originalGame?.awayTeamId;
    const selectedTeamId = side === 'home' ? this.homeTeamId : this.awayTeamId;
    return teamId === originalTeamId && teamId === selectedTeamId;
  }

  getSelectedHomeTeam(): Team | null {
    return this.teams().find((team) => team.id === this.homeTeamId) ?? null;
  }

  getSelectedAwayTeam(): Team | null {
    return this.teams().find((team) => team.id === this.awayTeamId) ?? null;
  }

  onHomeScoreChange(event: Event, nextInput?: HTMLInputElement): void {
    const target = event.target as HTMLInputElement;
    const sanitizedValue = target.value.replace(/\D+/g, '').slice(0, 1);
    if (target.value !== sanitizedValue) {
      target.value = sanitizedValue;
    }

    this.homeScore = this.parseScoreValue(sanitizedValue);

    if (sanitizedValue.length === 1 && nextInput) {
      nextInput.focus();
      nextInput.select();
      this.ensureInputVisible(nextInput);
    }
  }

  onAwayScoreChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const sanitizedValue = target.value.replace(/\D+/g, '').slice(0, 1);
    if (target.value !== sanitizedValue) {
      target.value = sanitizedValue;
    }

    this.awayScore = this.parseScoreValue(sanitizedValue);
  }

  onAwayScoreKeydown(
    event: KeyboardEvent,
    previousInput: HTMLInputElement,
  ): void {
    const target = event.target as HTMLInputElement;
    if (event.key !== 'Backspace' || target.value !== '') {
      return;
    }

    event.preventDefault();
    previousInput.focus();
    previousInput.select();
  }

  selectInputValue(event: FocusEvent): void {
    const target = event.target as HTMLInputElement;
    target.select();
    this.ensureInputVisible(target);
  }

  onSubmit() {
    if (!this.isValid()) return;
    const kickoffTime = this.combineKickoffDateTime();
    if (!kickoffTime) return;

    if (this.gameId()) {
      // Edit mode: send both game data and result
      const gameDto: UpdateGameDto = {
        homeTeamId: this.homeTeamId,
        awayTeamId: this.awayTeamId,
        kickoffTime,
      };

      const resultDto: UpdateGameResultDto = {
        homeScore: this.homeScore ?? 0,
        awayScore: this.awayScore ?? 0,
        isClosed: this.isClosed,
      };

      // Emit both as a combined object
      this.confirmed.emit({ ...gameDto, ...resultDto } as any);
    } else {
      // Create mode
      const dto: CreateGameDto = {
        homeTeamId: this.homeTeamId,
        awayTeamId: this.awayTeamId,
        kickoffTime,
      };
      this.confirmed.emit(dto);
    }

    this.reset();
  }

  onCancel() {
    this.cancelled.emit();
    this.reset();
  }

  private reset() {
    this.homeTeamId = '';
    this.awayTeamId = '';
    this.kickoffDate = null;
    this.kickoffTime = null;
    this.homeScore = null;
    this.awayScore = null;
    this.isClosed = false;
  }

  private combineKickoffDateTime(): Date | null {
    if (!this.kickoffDate || !this.kickoffTime) {
      return null;
    }

    const kickoff = new Date(this.kickoffDate);
    kickoff.setHours(
      this.kickoffTime.getHours(),
      this.kickoffTime.getMinutes(),
      0,
      0,
    );
    return kickoff;
  }

  private parseScoreValue(value: string): number | null {
    if (value === '') {
      return null;
    }

    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
      return null;
    }

    return Math.min(9, Math.max(0, parsed));
  }

  private ensureInputVisible(target: HTMLInputElement): void {
    if (typeof window === 'undefined') {
      return;
    }

    const alignInputToViewport = () => {
      target.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });

      const viewport = window.visualViewport;
      if (!viewport) {
        return;
      }

      const rect = target.getBoundingClientRect();
      const safeBottom = viewport.offsetTop + viewport.height - 24;
      if (rect.bottom > safeBottom) {
        const delta = rect.bottom - safeBottom;
        window.scrollBy({ top: delta, behavior: 'smooth' });
      }
    };

    window.setTimeout(alignInputToViewport, 60);
    window.setTimeout(alignInputToViewport, 260);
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
      if (this.isBodyScrollLockedByInstance) {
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
      this.isBodyScrollLockedByInstance = true;
      return;
    }

    if (!this.isBodyScrollLockedByInstance) {
      return;
    }

    const nextCount = Math.max(0, currentCount - 1);
    document.body.dataset[countKey] = String(nextCount);
    this.isBodyScrollLockedByInstance = false;

    if (nextCount === 0) {
      const scrollY = Number.parseInt(document.body.dataset[scrollYKey] ?? '0', 10);
      document.body.style.overflow = document.body.dataset[bodyOverflowKey] ?? '';
      document.body.style.position = document.body.dataset[bodyPositionKey] ?? '';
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

}
