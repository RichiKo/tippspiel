import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { PersistingService } from '../../auth/services/persisisting.service';

const publicUserEndpoints = new Set([
  '/api/users',
  '/api/users/login',
  '/api/users/password-reset',
]);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (
    !req.url.startsWith('/api/') ||
    (req.method === 'POST' && publicUserEndpoints.has(req.url))
  ) {
    return next(req);
  }

  const persistingService = inject(PersistingService);
  const token = persistingService.currentUser()?.token;
  if (!token) return next(req);

  const router = inject(Router);
  return next(
    req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    }),
  ).pipe(
    tap({
      error: (error: unknown) => {
        if (
          error instanceof HttpErrorResponse &&
          error.status === 401 &&
          persistingService.currentUser()?.token === token
        ) {
          persistingService.clear();
          if (router.url.split(/[?#]/)[0] !== '/reset-password') {
            void router.navigate(['/']);
          }
        }
      },
    }),
  );
};
