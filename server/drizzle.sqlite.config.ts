import { defineConfig } from 'drizzle-kit';

// SQLite migrations: `npm run db:generate -w server` creates them from src/schema/sqlite.ts.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema/sqlite.ts',
  out: process.env.DRIZZLE_OUT ?? './drizzle/sqlite',
  // Timestamp names: two PRs adding a migration no longer pick the same file name.
  migrations: { prefix: 'timestamp' },
});
