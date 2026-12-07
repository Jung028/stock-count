type Env = Record<string, string | undefined>;

// Integration tests drop tables in their afterAll, so under `bun test` they must never touch the app's database.
export function resolveDatabaseUrl(env: Env): string | undefined {
  if (env.NODE_ENV !== "test") return env.DATABASE_URL;
  if (env.TEST_DATABASE_URL) return env.TEST_DATABASE_URL;
  if (!env.DATABASE_URL) {
    throw new Error("Tests need DATABASE_URL (or TEST_DATABASE_URL) to find a Postgres server.");
  }
  const url = new URL(env.DATABASE_URL);
  url.pathname = `/${url.pathname.slice(1) || "postgres"}_test`;
  return url.toString();
}
