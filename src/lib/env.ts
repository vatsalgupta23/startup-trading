import "server-only";

const isProd = process.env.NODE_ENV === "production";

function required(name: string, devFallback: string): string {
  const value = process.env[name];
  if (value) return value;
  // Fail fast in production rather than running with a guessable default.
  if (isProd) throw new Error(`Missing required environment variable ${name}`);
  return devFallback;
}

export const env = {
  isProd,
  get sessionSecret() {
    const secret = required("SESSION_SECRET", "dev-only-insecure-session-secret-change-me");
    if (isProd && secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
    return secret;
  },
  /** The demo account picker lets anyone act as any user, so it is off in production unless forced on. */
  demoLoginEnabled: !isProd || process.env.ENABLE_DEMO_LOGIN === "true",
};
