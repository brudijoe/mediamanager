import 'dotenv/config';
import { serve } from '@hono/node-server';
import { WebSocketServer } from 'ws';
import app from './app.js';
import { startSubtitleChecker } from './lib/subtitleChecker.js';
import { startSubscriptionChecker } from './lib/subscription-checker.js';
import { backfillChannelIds } from './lib/channel-id-backfill.js';
import { backfillMusicVideos } from './lib/music-video-backfill.js';
import { ensureKeywords } from './keywords.js';
import { readEnv } from './env.js';
import { runMigrations } from './db/migrate.js';
import { waitForDatabase } from './db/wait-for-database.js';

let env;
try {
  env = readEnv();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

// Waits for the database first, so a missing database is not a migration failure.
// A real migration error still exits: retrying would only fail the same way.
try {
  await waitForDatabase();
  await runMigrations();
} catch (error) {
  console.error('Could not apply the database migrations:', error);
  process.exit(1);
}

serve({
  fetch: app.fetch,
  port: env.PORT,
  // Live updates to the app and the extension (GET /events).
  websocket: { server: new WebSocketServer({ noServer: true }) },
}, (info) => {
  console.log(`Server is running on http://localhost:${info.port}/health`);
  startSubtitleChecker();
  startSubscriptionChecker();
  ensureKeywords().catch((error) => {
    console.error('Could not prepare the keywords table:', error);
  });
  backfillChannelIds().catch((error) => {
    console.error('Could not fill in the YouTube ids of the channels:', error);
  });
  // Runs in the background: the app works meanwhile, old albums just show no marker yet.
  backfillMusicVideos().catch((error) => {
    console.error('Could not mark the music videos of saved albums:', error);
  });
});

export default app;