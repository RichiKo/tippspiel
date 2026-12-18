export const LINK_TTL_MS = 6 * 60 * 60 * 1000;
export const REQUEST_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface ResetState {
  resetLastRequestedAt?: Date | null;
  resetTokenExpiresAt?: Date | null;
}

export function linkExpiry(now: Date): Date {
  return new Date(now.getTime() + LINK_TTL_MS);
}

export function isLinkValid(state: ResetState, now: Date): boolean {
  return (
    state.resetTokenExpiresAt != null &&
    state.resetTokenExpiresAt.getTime() > now.getTime()
  );
}

export function isRequestLinkable(state: ResetState, now: Date): boolean {
  return (
    state.resetLastRequestedAt != null &&
    state.resetLastRequestedAt.getTime() + REQUEST_TTL_MS >= now.getTime()
  );
}

export function isRequestOpen(state: ResetState, now: Date): boolean {
  return (
    state.resetLastRequestedAt != null &&
    (isRequestLinkable(state, now) || isLinkValid(state, now))
  );
}

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

export function exceedsPasswordMaxBytes(password: string): boolean {
  return Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES;
}
