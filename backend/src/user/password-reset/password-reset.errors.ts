import { HttpException } from '@nestjs/common';

export const PASSWORD_RESET_CODES = {
  validationFailed: 'password_reset.validation_failed',
  accountNotFound: 'password_reset.account_not_found',
  accountAmbiguous: 'password_reset.account_ambiguous',
  requestNotOpen: 'password_reset.request_not_open',
  requestNotLinkable: 'password_reset.request_not_linkable',
  linkInvalid: 'password_reset.link_invalid',
} as const;

export class PasswordResetException extends HttpException {
  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(details ? { code, message, details } : { code, message }, status);
  }

  static accountNotFound(): PasswordResetException {
    return new PasswordResetException(
      404,
      PASSWORD_RESET_CODES.accountNotFound,
      'No account with this email',
    );
  }

  static accountAmbiguous(): PasswordResetException {
    return new PasswordResetException(
      409,
      PASSWORD_RESET_CODES.accountAmbiguous,
      'Email matches more than one account',
    );
  }

  static requestNotOpen(): PasswordResetException {
    return new PasswordResetException(
      409,
      PASSWORD_RESET_CODES.requestNotOpen,
      'No open reset request for this account',
    );
  }

  static requestNotLinkable(): PasswordResetException {
    return new PasswordResetException(
      409,
      PASSWORD_RESET_CODES.requestNotLinkable,
      'A reset link requires a reset request within the last 7 days',
    );
  }

  static linkInvalid(): PasswordResetException {
    return new PasswordResetException(
      410,
      PASSWORD_RESET_CODES.linkInvalid,
      'Reset link is invalid or expired',
    );
  }

  static validationFailed(
    fields: Array<Record<string, unknown>>,
  ): PasswordResetException {
    return new PasswordResetException(
      400,
      PASSWORD_RESET_CODES.validationFailed,
      'Validation failed',
      { fields },
    );
  }
}
