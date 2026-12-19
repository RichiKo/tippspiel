type Json = { [key: string]: Json | string };

function flatKeys(node: Json | string, prefix = ''): string[] {
  if (typeof node === 'string') {
    return [prefix];
  }
  return Object.keys(node).flatMap((k) =>
    flatKeys(node[k], prefix ? `${prefix}.${k}` : k),
  );
}

function flatValues(node: Json | string): string[] {
  return typeof node === 'string'
    ? [node]
    : Object.values(node).flatMap((v) => flatValues(v));
}

describe('password-reset i18n', () => {
  async function load(lang: string): Promise<Json> {
    const res = await fetch(`/assets/i18n/${lang}.json`);
    return (await res.json()) as Json;
  }

  it('de.json and uk.json have the same passwordReset key set', async () => {
    const de = await load('de');
    const uk = await load('uk');
    const deKeys = flatKeys(de['passwordReset'], 'passwordReset').sort();
    const ukKeys = flatKeys(uk['passwordReset'], 'passwordReset').sort();
    expect(deKeys.length).toBeGreaterThan(0);
    expect(ukKeys).toEqual(deKeys);
    expect(deKeys).toContain('passwordReset.errors.link_invalid');
    expect(deKeys).toContain('passwordReset.admin.linkValidUntil');
  });

  it('F-06: both languages have passwordReset.reset.retry', async () => {
    for (const lang of ['de', 'uk']) {
      const json = await load(lang);
      expect(flatKeys(json['passwordReset'], 'passwordReset')).toContain(
        'passwordReset.reset.retry',
      );
    }
  });

  it('T23/AC-14: limits 8 and 72 are named in reasons and in the password hint (de + uk)', async () => {
    for (const lang of ['de', 'uk']) {
      const json = await load(lang);
      const pr = json['passwordReset'] as Json;
      const reasons = pr['reasons'] as Json;
      const reset = pr['reset'] as Json;
      expect(reasons['password_too_short'] as string).withContext(lang).toContain('8');
      expect(reasons['password_too_long'] as string).withContext(lang).toContain('72');
      const hint = reset['passwordHint'] as string;
      expect(hint).withContext(`${lang} passwordHint`).toBeDefined();
      expect(hint).withContext(lang).toContain('8');
      expect(hint).withContext(lang).toContain('72');
    }
  });

  // The hint only names the limits (owner decision 2026-12-19); the byte rule is
  // explained in the too-long error, where it actually applies.
  it('G-03/AC-14: the too-long error describes the byte rule like the spec, no "count double" rule (de + uk)', async () => {
    const expected: Record<string, string> = { de: 'Nicht-ASCII', uk: 'не-ASCII' };
    for (const lang of ['de', 'uk']) {
      const pr = (await load(lang))['passwordReset'] as Json;
      const texts = [(pr['reasons'] as Json)['password_too_long'] as string];
      for (const text of texts) {
        expect(text).withContext(lang).not.toMatch(/doppelt|за два/);
        expect(text).withContext(lang).toContain(expected[lang]);
      }
    }
  });

  it('G-07: the de passwordReset block uses real umlauts, no ae/oe/ue/ss transliterations', async () => {
    const de = (await load('de'))['passwordReset'];
    const text = flatValues(de).join(' ');
    expect(text).not.toMatch(
      /Passwoert|Schliess|Uebersicht|Zurueck|erfaehr|\bfuer\b|pruef|gueltig|moeglich|ueberein/,
    );
  });

  it('both languages have auth.login.forgotPassword', async () => {
    for (const lang of ['de', 'uk']) {
      const json = await load(lang);
      expect(flatKeys(json['auth'], 'auth')).toContain('auth.login.forgotPassword');
    }
  });
});
