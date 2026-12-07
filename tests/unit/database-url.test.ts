import { describe, expect, test } from "bun:test";
import { resolveDatabaseUrl } from "~/shared/infrastructure/database-url";

const DEV = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

describe("resolveDatabaseUrl", () => {
  test("outside tests, uses DATABASE_URL unchanged", () => {
    expect(resolveDatabaseUrl({ NODE_ENV: "development", DATABASE_URL: DEV })).toBe(DEV);
  });

  test("outside tests, with no DATABASE_URL, returns undefined so the driver's own defaults apply", () => {
    expect(resolveDatabaseUrl({ NODE_ENV: "production" })).toBeUndefined();
  });

  test("under tests, never points at the app's database: appends _test to its name", () => {
    expect(resolveDatabaseUrl({ NODE_ENV: "test", DATABASE_URL: DEV })).toBe(
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres_test",
    );
  });

  test("under tests, TEST_DATABASE_URL wins when set", () => {
    const explicit = "postgresql://postgres:postgres@127.0.0.1:54322/ci_db";
    expect(resolveDatabaseUrl({ NODE_ENV: "test", DATABASE_URL: DEV, TEST_DATABASE_URL: explicit })).toBe(explicit);
  });

  test("under tests, keeps query parameters", () => {
    expect(resolveDatabaseUrl({ NODE_ENV: "test", DATABASE_URL: `${DEV}?sslmode=disable` })).toBe(
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres_test?sslmode=disable",
    );
  });

  test("under tests, with no database URL at all, refuses rather than guess", () => {
    expect(() => resolveDatabaseUrl({ NODE_ENV: "test" })).toThrow(/DATABASE_URL/);
  });
});
