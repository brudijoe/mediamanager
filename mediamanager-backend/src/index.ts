import 'dotenv/config';
import { serve } from '@hono/node-server';
import app from './app.js';
import { startSubtitleChecker } from './lib/subtitleChecker.js';
import { ensureKeywords } from './keywords.js';
import { readEnv } from './env.js';
import { runMigrations } from './db/migrate.js';

let env;
try {
  env = readEnv();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

// Exits when the database is not reachable yet: Docker's restart policy starts the
// backend again, and locally the database has to run before `npm run dev` anyway.
try {
  await runMigrations();
} catch (error) {
  console.error('Could not apply the database migrations:', error);
  process.exit(1);
}

serve({
  fetch: app.fetch,
  port: env.PORT
}, (info) => {
  console.log(`Server is running on http://localhost:${info.port}/health`);
  startSubtitleChecker();
  ensureKeywords().catch((error) => {
    console.error('Could not prepare the keywords table:', error);
  });
});

export default app;