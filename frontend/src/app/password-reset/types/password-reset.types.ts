export type PasswordResetErrorCode =
  | 'password_reset.validation_failed'
  | 'password_reset.account_not_found'
  | 'password_reset.account_ambiguous'
  | 'password_reset.request_not_open'
  | 'password_reset.request_not_linkable'
  | 'password_reset.link_invalid';

export type ValidationReason =
  | 'email_invalid'
  | 'required'
  | 'password_too_short'
  | 'password_too_long'
  | 'password_mismatch';

export interface PasswordResetContact {
  adminContact: string | null;
}

export interface PasswordResetRequest {
  userId: number;
  username: string;
  email: string;
  lastRequestedAt: string;
  linkExpiresAt: string | null;
  linkable: boolean;
}

export interface PasswordResetLink {
  token: string;
  expiresAt: string;
}

export interface PasswordResetRedeemResult {
  email: string;
}

export interface PasswordResetError {
  status: number;
  code?: PasswordResetErrorCode;
  reasons: ValidationReason[];
}
