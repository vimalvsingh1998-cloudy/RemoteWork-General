import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { closeDb, databaseUrl, getDb } from "./index";

const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "drizzle");

export async function runMigrations(): Promise<void> {
  await migrate(getDb(), { migrationsFolder });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  runMigrations()
    .then(() => {
      console.log(`Migrations applied to ${databaseUrl()}`);
      closeDb();
    })
    .catch((err: unknown) => {
      console.error("Migration failed:", err);
      closeDb();
      process.exit(1);
    });
}
