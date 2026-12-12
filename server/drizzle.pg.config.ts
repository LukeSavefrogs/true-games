import { defineConfig } from 'drizzle-kit';

// Migrazioni per postgresql: `npm run db:generate -w server` le crea da src/schema/pg.ts.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/pg.ts',
  out: process.env.DRIZZLE_OUT ?? './drizzle/pg',
});
