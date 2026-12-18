import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');
const read = (p: string): string => readFileSync(join(root, p), 'utf8');

describe('password-reset documentation (AC-02, T15)', () => {
  it('API.md describes the seven reset endpoints', () => {
    const api = read('backend/API.md');
    expect(api).toContain('Password Reset');
    expect(api).toContain(
      'docs/features/password-reset/contracts/openapi.yaml',
    );
    for (const op of [
      'getPasswordResetContact',
      'requestPasswordReset',
      'listPasswordResetRequests',
      'createPasswordResetLink',
      'discardPasswordResetRequest',
      'verifyPasswordResetLink',
      'redeemPasswordResetLink',
    ]) {
      expect(api).toContain(op);
    }
  });

  it('AC-14 (G-01): contract and API.md state the 72-byte (UTF-8) limit and the pre-check before bcrypt', () => {
    const api = read('backend/API.md');
    expect(api).toMatch(/8 Zeichen bis 72 Bytes \(UTF-8\)/);
    const contract = read(
      'docs/features/password-reset/contracts/openapi.yaml',
    );
    expect(contract).toContain('x-max-bytes: 72');
    expect(contract).toMatch(/8 Zeichen bis 72 Bytes \(UTF-8\)/);
    expect(contract).not.toMatch(/8–72 Zeichen/);
    expect(contract).toMatch(/vor dem bcrypt-Hashing/);
  });

  it('ERD.md and erdiagram.mmd show the four reset columns', () => {
    for (const file of ['backend/ERD.md', 'erdiagram.mmd']) {
      const text = read(file);
      for (const col of [
        'resetFirstRequestedAt',
        'resetLastRequestedAt',
        'resetTokenHash',
        'resetTokenExpiresAt',
      ]) {
        expect({ file, col, found: text.includes(col) }).toEqual({
          file,
          col,
          found: true,
        });
      }
    }
  });

  it('deployment.md names the variable, release order and go-live precondition', () => {
    const dep = read('.ai/rules/deployment.md');
    expect(dep).toContain('PASSWORD_RESET_ADMIN_CONTACT');
    expect(dep).toContain('admin-role-lockdown');
    expect(dep).toMatch(/Migration\s*(→|->)\s*Backend\s*(→|->)\s*Frontend/);
  });
});
