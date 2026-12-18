import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  PasswordResetContact,
  PasswordResetError,
  PasswordResetErrorCode,
  PasswordResetLink,
  PasswordResetRedeemResult,
  PasswordResetRequest,
  ValidationReason,
} from '../types/password-reset.types';

export function toPasswordResetError(
  err: HttpErrorResponse,
): PasswordResetError {
  const body = err.error as
    | {
        code?: PasswordResetErrorCode;
        details?: { fields?: { field: string; reason: ValidationReason }[] };
      }
    | null
    | undefined;
  const fields = body?.details?.fields;
  return {
    status: err.status,
    code: body?.code,
    reasons: Array.isArray(fields) ? fields.map((f) => f.reason) : [],
  };
}

@Injectable({ providedIn: 'root' })
export class PasswordResetService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/password-reset';

  getContact(): Observable<PasswordResetContact> {
    return this.http.get<PasswordResetContact>(`${this.apiUrl}/contact`);
  }

  requestReset(email: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/requests`, { email });
  }

  listRequests(): Observable<PasswordResetRequest[]> {
    return this.http.get<PasswordResetRequest[]>(`${this.apiUrl}/requests`);
  }

  createLink(userId: number): Observable<PasswordResetLink> {
    return this.http.post<PasswordResetLink>(
      `${this.apiUrl}/requests/${userId}/link`,
      {},
    );
  }

  discard(userId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/requests/${userId}`);
  }

  verifyLink(token: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/link/verify`, { token });
  }

  redeem(
    token: string,
    newPassword: string,
    newPasswordRepeat: string,
  ): Observable<PasswordResetRedeemResult> {
    return this.http.post<PasswordResetRedeemResult>(
      `${this.apiUrl}/link/redeem`,
      { token, newPassword, newPasswordRepeat },
    );
  }
}
