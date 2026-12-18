import { generateResetToken, hashResetToken } from './reset-token';

describe('reset-token', () => {
  it('token is 32 bytes base64url, 43 chars', () => {
    const t = generateResetToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(t, 'base64url')).toHaveLength(32);
  });
  it('tokens differ', () => {
    expect(generateResetToken()).not.toBe(generateResetToken());
  });
  it('hash is sha256 hex, differs from token, deterministic', () => {
    const t = generateResetToken();
    const h = hashResetToken(t);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toBe(t);
    expect(hashResetToken(t)).toBe(h);
    expect(hashResetToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
