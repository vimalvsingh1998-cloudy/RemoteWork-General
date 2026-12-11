import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Applies the drizzle migrations to the throwaway e2e database before the suite runs, so any
 * API route that is not mocked still finds its tables instead of crashing. The specs mock every
 * API the page calls, so nothing here seeds data.
 */
export default async function globalSetup(): Promise<void> {
  const projectRoot = resolve(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
  // Same file the web server opens through its relative `file:./data/e2e.db` URL.
  process.env.DATABASE_URL = `file:${resolve(projectRoot, "data", "e2e.db")}`;

  const { runMigrations } = await import("../../src/db/migrate");
  const { closeDb } = await import("../../src/db/index");
  try {
    await runMigrations();
  } finally {
    closeDb();
  }
}
