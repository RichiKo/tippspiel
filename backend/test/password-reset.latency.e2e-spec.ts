// Latency check for the password reset (spec section 6, QG-3a / QG-3b).
//
// Opt-in only. Without PASSWORD_RESET_LATENCY_BASE_URL the suite is skipped.
// The suite refuses to run against any host other than localhost / 127.0.0.1 / [::1]:
// every run creates 101 accounts (latency-<stamp>-<n>@example.test, fixed password) that
// are NOT deleted (there is no user-delete endpoint), so it must only ever hit a
// disposable database - never the production deployment.
//
// Variables:
//   PASSWORD_RESET_LATENCY_BASE_URL     e.g. http://localhost:3000
//   PASSWORD_RESET_LATENCY_ADMIN_EMAIL / PASSWORD_RESET_LATENCY_ADMIN_PASSWORD  (existing admin)
//
// Local Docker setup (throwaway stack; the root docker-compose.yml is the production
// deployment and publishes no backend port, so do not use it as is):
//   1. Start a throwaway Postgres and the backend image, publishing the backend on 3000:
//        docker network create pr-latency
//        docker run -d --name pr-latency-pg --network pr-latency -e POSTGRES_PASSWORD=test \
//          -e POSTGRES_DB=tippspiel_latency postgres:15
//        # build from a copy without host node_modules/dist (no .dockerignore in backend/):
//        rsync -a --exclude node_modules --exclude dist --exclude '.env*' backend/ /tmp/pr-ctx/
//        docker build -t pr-latency-backend /tmp/pr-ctx
//        docker run -d --name pr-latency-app --network pr-latency -p 127.0.0.1:3000:3000 \
//          -e NODE_ENV=production -e JWT_SECRET=latency \
//          -e DATABASE_HOST=pr-latency-pg -e DATABASE_USER=postgres -e DATABASE_PASSWORD=test \
//          -e DATABASE_NAME=tippspiel_latency -e PASSWORD_RESET_ADMIN_CONTACT=admin@example.test \
//          pr-latency-backend
//      Build the schema from the migrations (incl. IDX_users_reset_token_hash and the CHECKs),
//      not via TYPEORM_SYNCHRONIZE, so the p95 values apply to the production schema:
//        docker exec pr-latency-app npm run db:run:prod
//   2. Register an admin (POST /users) and promote it:
//        docker exec pr-latency-pg psql -U postgres tippspiel_latency \
//          -c "UPDATE users SET role = 'admin' WHERE email = '<admin email>'"
//   3. Run:
//        PASSWORD_RESET_LATENCY_BASE_URL=http://localhost:3000 \
//        PASSWORD_RESET_LATENCY_ADMIN_EMAIL=... PASSWORD_RESET_LATENCY_ADMIN_PASSWORD=... \
//        npx jest --config test/jest-e2e.json password-reset.latency
//      The p95 values are logged as "QG-3a request p95 = ..." and "QG-3b verify+redeem p95 = ...".
//   4. Cleanup (removes all latency-* test accounts together with the database):
//        docker rm -f pr-latency-app pr-latency-pg && docker network rm pr-latency
//   Measured run 2026-12-18 (throwaway stack above, schema from the migrations incl.
//   IDX_users_reset_token_hash and the three CHK_users_reset_* constraints, redeem with the
//   pre-check before bcrypt): QG-3a request p95 = 5.1 ms, QG-3b verify+redeem p95 = 65.3 ms.
const baseUrl = process.env.PASSWORD_RESET_LATENCY_BASE_URL?.replace(/\/$/, '');
const adminEmail = process.env.PASSWORD_RESET_LATENCY_ADMIN_EMAIL;
const adminPassword = process.env.PASSWORD_RESET_LATENCY_ADMIN_PASSWORD;

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

function isLocalBaseUrl(url: string): boolean {
  try {
    return LOCAL_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

if (baseUrl && !isLocalBaseUrl(baseUrl)) {
  throw new Error(
    `PASSWORD_RESET_LATENCY_BASE_URL must point to localhost / 127.0.0.1 (got ${baseUrl}); ` +
      'refusing to create test accounts on a non-local environment.',
  );
}

const RUNS = 100;
const REQUEST_P95_MS = 500;
const LINK_P95_MS = 800;
const PASSWORD = 'LatencyTest-1234';

const latency = baseUrl ? describe : describe.skip;

interface Reply {
  status: number;
  body: unknown;
}

async function call(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Reply> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    body: text ? (JSON.parse(text) as unknown) : null,
  };
}

async function timed(fn: () => Promise<Reply>): Promise<[Reply, number]> {
  const start = performance.now();
  const reply = await fn();
  return [reply, performance.now() - start];
}

function p95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

interface Account {
  id: number;
  email: string;
}

latency('Password reset latency (local Docker environment)', () => {
  const stamp = Date.now();
  const accounts: Account[] = [];
  let adminAuth: Record<string, string>;

  const createLink = async (account: Account): Promise<string> => {
    await call('POST', '/password-reset/requests', { email: account.email });
    const link = await call(
      'POST',
      `/password-reset/requests/${account.id}/link`,
      undefined,
      adminAuth,
    );
    expect(link.status).toBe(201);
    return (link.body as { token: string }).token;
  };

  beforeAll(async () => {
    const login = await call('POST', '/users/login', {
      user: { email: adminEmail, password: adminPassword },
    });
    expect(login.status).toBe(201);
    adminAuth = {
      Authorization: `Token ${(login.body as { user: { token: string } }).user.token}`,
    };
    for (let i = 0; i <= RUNS; i++) {
      const email = `latency-${stamp}-${i}@example.test`;
      const created = await call('POST', '/users', {
        user: {
          username: `lat${stamp % 100000}x${i}`,
          email,
          password: PASSWORD,
        },
      });
      expect(created.status).toBe(201);
      accounts.push({
        id: (created.body as { user: { id: number } }).user.id,
        email,
      });
    }
  }, 120_000);

  it('QG-3a: request submission p95 <= 500 ms over 100 runs', async () => {
    const warmup = await call('POST', '/password-reset/requests', {
      email: accounts[0].email.toUpperCase(),
    });
    expect(warmup.status).toBe(204);

    const times: number[] = [];
    for (let i = 1; i <= RUNS; i++) {
      const [reply, ms] = await timed(() =>
        call('POST', '/password-reset/requests', { email: accounts[i].email }),
      );
      expect(reply.status).toBe(204);
      times.push(ms);
    }
    const value = p95(times);
    console.log(
      `QG-3a request p95 = ${value.toFixed(1)} ms (n=${times.length})`,
    );
    expect(value).toBeLessThanOrEqual(REQUEST_P95_MS);
  }, 120_000);

  it('QG-3b: verify + redeem p95 <= 800 ms over 100 runs', async () => {
    // warm-up, not counted
    const warm = await createLink(accounts[0]);
    await call('POST', '/password-reset/link/verify', { token: warm });
    await call('POST', '/password-reset/link/redeem', {
      token: warm,
      newPassword: PASSWORD,
      newPasswordRepeat: PASSWORD,
    });

    const times: number[] = [];
    for (let i = 1; i <= RUNS; i++) {
      const token = await createLink(accounts[i]);
      const [replies, ms] = await timed(async () => {
        const verify = await call('POST', '/password-reset/link/verify', {
          token,
        });
        expect(verify.status).toBe(204);
        return call('POST', '/password-reset/link/redeem', {
          token,
          newPassword: PASSWORD,
          newPasswordRepeat: PASSWORD,
        });
      });
      expect(replies.status).toBe(200);
      expect((replies.body as { email: string }).email).toBe(accounts[i].email);
      times.push(ms);
    }
    const value = p95(times);
    console.log(
      `QG-3b verify+redeem p95 = ${value.toFixed(1)} ms (n=${times.length})`,
    );
    expect(value).toBeLessThanOrEqual(LINK_P95_MS);
  }, 300_000);
});
