import { SQL } from "bun";
import { resolveDatabaseUrl } from "./database-url";

// Kept on globalThis so dev-server module reloads reuse one connection pool instead of leaking a new one per reload.
const store = globalThis as typeof globalThis & { __stockCountSql?: SQL };

function createClient(): SQL {
  const url = resolveDatabaseUrl(process.env);
  return url ? new SQL(url) : new SQL();
}

export const sql = (store.__stockCountSql ??= createClient());
export { SQL };

export async function runMigrations(dir = "supabase/migrations") {
  const glob = new Bun.Glob("*.sql");
  const files = [...glob.scanSync({ cwd: dir })].sort();
  for (const file of files) {
    await sql.file(`${dir}/${file}`);
  }
}
