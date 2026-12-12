import { defineConfig } from 'drizzle-kit';

// SQLite migrations: `npm run db:generate -w server` creates them from src/schema/sqlite.ts.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema/sqlite.ts',
  out: process.env.DRIZZLE_OUT ?? './drizzle/sqlite',
});
