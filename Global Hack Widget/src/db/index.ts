import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type DB = LibSQLDatabase<typeof schema>;

const DEFAULT_URL = "file:./data/intel.db";

let cached: { client: Client; db: DB } | null = null;

export function databaseUrl(): string {
  return process.env.DATABASE_URL?.trim() || DEFAULT_URL;
}

/** One libSQL client per process. Local `file:` URLs get their folder created on first use. */
export function getDb(): DB {
  if (cached) return cached.db;
  const url = databaseUrl();
  if (url.startsWith("file:")) {
    mkdirSync(dirname(resolve(url.slice("file:".length))), { recursive: true });
  }
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  const db = drizzle(client, { schema });
  cached = { client, db };
  return db;
}

export function closeDb(): void {
  cached?.client.close();
  cached = null;
}

export { schema };
