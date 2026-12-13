import { defineConfig } from 'drizzle-kit';

// MySQL and MariaDB migrations: `npm run db:generate -w server` creates them from src/schema/mysql.ts.
export default defineConfig({
  dialect: 'mysql',
  schema: './src/schema/mysql.ts',
  out: process.env.DRIZZLE_OUT ?? './drizzle/mysql',
});
