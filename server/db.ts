import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile();
export const zone = process.env.APP_TIMEZONE || "Asia/Kolkata";
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(new Date());
export async function connect(url = process.env.DATABASE_URL) {
  const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  if (url) {
    const pool = new pg.Pool({ connectionString: url });
    await pool.query(schema);
    return {
      query: async (sql: string, args: unknown[] = []) =>
        (await pool.query(sql, args)).rows,
      close: () => pool.end(),
    };
  }
  const db = new PGlite(process.env.NODE_ENV === "test" ? undefined : "./data");
  await db.exec(schema);
  return {
    query: async (sql: string, args: unknown[] = []) =>
      (await db.query<Record<string, any>>(sql, args)).rows,
    close: () => db.close(),
  };
}
export type Query = Awaited<ReturnType<typeof connect>>["query"];
