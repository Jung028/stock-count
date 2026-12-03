import { sql, SQL } from "bun";

export { sql, SQL };

export async function runMigrations(dir = "supabase/migrations") {
  const glob = new Bun.Glob("*.sql");
  const files = [...glob.scanSync({ cwd: dir })].sort();
  for (const file of files) {
    await sql.file(`${dir}/${file}`);
  }
}
