import { Route } from '@angular/router';
import { AuthGuard } from './shared/guards/auth.guard';
import { routes } from './app.routes';
import { ForgotPasswordComponent } from './auth/components/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './auth/components/reset-password/reset-password.component';
import { ResetRequestsAdminComponent } from './password-reset/components/reset-requests-admin/reset-requests-admin.component';

describe('password-reset routes', () => {
  function find(path: string): Route | undefined {
    return routes.find((r) => r.path === path);
  }

  it('lazy-loads ForgotPasswordComponent on /forgot-password without a guard', async () => {
    const route = find('forgot-password');
    expect(route).toBeDefined();
    expect(route?.canActivate).toBeUndefined();
    expect(route?.loadComponent).toBeDefined();
    expect(await (route!.loadComponent as () => Promise<unknown>)()).toBe(ForgotPasswordComponent);
  });

  it('lazy-loads ResetPasswordComponent on /reset-password without a guard', async () => {
    const route = find('reset-password');
    expect(route).toBeDefined();
    expect(route?.canActivate).toBeUndefined();
    expect(await (route!.loadComponent as () => Promise<unknown>)()).toBe(ResetPasswordComponent);
  });

  it('lazy-loads ResetRequestsAdminComponent on /password-reset behind AuthGuard', async () => {
    const route = find('password-reset');
    expect(route).toBeDefined();
    expect(route?.canActivate).toEqual([AuthGuard]);
    expect(await (route!.loadComponent as () => Promise<unknown>)()).toBe(
      ResetRequestsAdminComponent,
    );
  });

  it('keeps the wildcard route last', () => {
    expect(routes[routes.length - 1].path).toBe('**');
  });
});
