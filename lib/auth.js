import { betterAuth } from 'better-auth';

const DEFAULT_SESSION_TTL_SECONDS = 12 * 60 * 60;
const DEFAULT_SESSION_REFRESH_SECONDS = 60 * 60;
const MIN_PASSWORD_LENGTH = 12;

function positiveNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function createAuth(options = {}) {
  // validateSchema stays on in production: Better Auth compares the live Postgres schema
  // with what it writes and refuses requests on a mismatch. Only the pg-mem test harness
  // turns it off, because pg-mem cannot answer the pg_catalog introspection query.
  const { pool = null, env = process.env, allowSignUp = false, validateSchema = true } = options;
  const secret = env.DASHBOARD_SESSION_SECRET || '';
  if (!pool || !secret) return null;

  const isProduction = env.NODE_ENV === 'production';
  // PUBLIC_ORIGIN accepts a comma-separated list so one deployment can serve
  // several hostnames. The first entry is the canonical base URL; every entry
  // is trusted for the CSRF and cookie checks.
  const origins = (env.PUBLIC_ORIGIN || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return betterAuth({
    database: pool,
    secret,
    baseURL: origins[0] || undefined,
    trustedOrigins: origins,
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      // The dashboard is a single-owner archive; accounts are seeded by
      // scripts/create-owner.mjs, never through the running server.
      disableSignUp: !allowSignUp,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      requireEmailVerification: false,
    },
    session: {
      expiresIn: positiveNumber(env.DASHBOARD_SESSION_TTL_SECONDS, DEFAULT_SESSION_TTL_SECONDS),
      updateAge: DEFAULT_SESSION_REFRESH_SECONDS,
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 15 * 60, max: 5 },
      },
    },
    advanced: {
      useSecureCookies: isProduction,
      defaultCookieAttributes: {
        httpOnly: true,
        // `lax` rather than `strict`: the Google OAuth callback is a top-level
        // cross-site redirect, and a strict cookie would not be sent with it.
        // Cross-origin mutations remain blocked by validateMutationOrigin.
        sameSite: 'lax',
        path: '/',
        secure: isProduction,
      },
      cookies: {
        session_token: { name: isProduction ? '__Host-fitbit_session' : 'fitbit_session' },
      },
      database: { validateSchema },
    },
  });
}

export const authConstants = {
  DEFAULT_SESSION_TTL_SECONDS,
  MIN_PASSWORD_LENGTH,
};
