import 'dotenv/config';
import { serve } from '@hono/node-server';
import app from './app.js';
import { startSubtitleChecker } from './lib/subtitleChecker.js';
import { ensureKeywords } from './keywords.js';

const port = Number(process.env.PORT ?? 3000);

serve({
  fetch: app.fetch,
  port
}, (info) => {
  console.log(`Server is running on http://localhost:${info.port}/health`);
  startSubtitleChecker();
  ensureKeywords().catch((error) => {
    console.error('Could not prepare the keywords table:', error);
  });
});

export default app;