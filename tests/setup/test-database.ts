import { SQL } from "bun";
import { resolveDatabaseUrl } from "~/shared/infrastructure/database-url";

const testUrl = resolveDatabaseUrl({ ...process.env, NODE_ENV: "test" });
if (testUrl) {
  const name = new URL(testUrl).pathname.slice(1);
  const admin = new URL(testUrl);
  admin.pathname = "/postgres";
  const server = new SQL(admin.toString());
  const [existing] = await server`select 1 from pg_database where datname = ${name}`;
  if (!existing) await server.unsafe(`create database "${name.replaceAll('"', '""')}"`);
  await server.close();
}
