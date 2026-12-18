import { defineConfig } from 'drizzle-kit';

// PostgreSQL migrations: `npm run db:generate -w server` creates them from src/schema/pg.ts.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/pg.ts',
  out: process.env.DRIZZLE_OUT ?? './drizzle/pg',
  // Timestamp names: two PRs adding a migration no longer pick the same file name.
  migrations: { prefix: 'timestamp' },
});
