import { defineConfig } from 'drizzle-kit';

// Migrazioni per sqlite: `npm run db:generate -w server` le crea da src/schema/sqlite.ts.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema/sqlite.ts',
  out: process.env.DRIZZLE_OUT ?? './drizzle/sqlite',
});
