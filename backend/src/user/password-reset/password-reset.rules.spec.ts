import {
  LINK_TTL_MS,
  REQUEST_TTL_MS,
  isLinkValid,
  isRequestLinkable,
  isRequestOpen,
  linkExpiry,
} from './password-reset.rules';

const MIN = 60_000;
const H = 60 * MIN;
const D = 24 * H;
const NOW = new Date('2026-06-15T12:00:00.000Z');
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs);

describe('password-reset.rules', () => {
  it('constants', () => {
    expect(LINK_TTL_MS).toBe(6 * H);
    expect(REQUEST_TTL_MS).toBe(7 * D);
  });

  it('linkExpiry = now + 6h', () => {
    expect(linkExpiry(NOW).getTime()).toBe(NOW.getTime() + 6 * H);
  });

  describe('isLinkValid', () => {
    const created = NOW;
    const state = { resetTokenExpiresAt: linkExpiry(created) };
    it('valid at +5h59', () => {
      expect(isLinkValid(state, at(5 * H + 59 * MIN))).toBe(true);
    });
    it('invalid at +6h01', () => {
      expect(isLinkValid(state, at(6 * H + MIN))).toBe(false);
    });
    it('invalid without expiry', () => {
      expect(isLinkValid({ resetTokenExpiresAt: null }, NOW)).toBe(false);
    });
  });

  describe('request without link (last request = NOW)', () => {
    const state = { resetLastRequestedAt: NOW, resetTokenExpiresAt: null };
    it('open and linkable at +7d -1min', () => {
      const n = at(7 * D - MIN);
      expect(isRequestOpen(state, n)).toBe(true);
      expect(isRequestLinkable(state, n)).toBe(true);
    });
    it('neither at +7d +1min', () => {
      const n = at(7 * D + MIN);
      expect(isRequestOpen(state, n)).toBe(false);
      expect(isRequestLinkable(state, n)).toBe(false);
    });
  });

  describe('link created at +6d23h', () => {
    const state = {
      resetLastRequestedAt: NOW,
      resetTokenExpiresAt: linkExpiry(at(6 * D + 23 * H)),
    };
    it('open but not linkable at +7d1h', () => {
      const n = at(7 * D + H);
      expect(isLinkValid(state, n)).toBe(true);
      expect(isRequestOpen(state, n)).toBe(true);
      expect(isRequestLinkable(state, n)).toBe(false);
    });
    it('not open at +7d5h01', () => {
      const n = at(7 * D + 5 * H + MIN);
      expect(isRequestOpen(state, n)).toBe(false);
      expect(isRequestLinkable(state, n)).toBe(false);
    });
  });

  it('null resetLastRequestedAt is neither open nor linkable, even with link', () => {
    const state = {
      resetLastRequestedAt: null,
      resetTokenExpiresAt: linkExpiry(NOW),
    };
    expect(isRequestOpen(state, NOW)).toBe(false);
    expect(isRequestLinkable(state, NOW)).toBe(false);
  });
});
