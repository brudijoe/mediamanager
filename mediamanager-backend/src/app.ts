import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import videos from './videos.js';
import albums from './albums.js';
import artists, { idols, members } from './artists.js';
import entertainmentChannels from './entertainment-channels.js';
import health from './health.js';
import images from './images.js';
import keywords from './keywords.js';
import newVideos from './new-videos.js';
import subscriptions from './subscriptions.js';
import system from './system.js';
import { announceChanges, liveEvents } from './lib/live-updates.js';

const app = new Hono();

app.use('*', cors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
}));

// The largest real body (a 5000-character description plus ids) stays far below this.
// Bigger bodies are rejected before they are read into memory.
export const MAX_BODY_BYTES = 100 * 1024;
// A highlight's picture (a frame of about 25 KB as base64, ADR 0027) gets more room,
// so a busy frame is not rejected; every other route keeps the small limit.
export const MAX_PICTURE_BODY_BYTES = 512 * 1024;
const PICTURE_UPLOAD_PATH = /^\/videos\/\d+\/highlights\/\d+\/image$/;

function tooLarge(context: Context) {
    return context.json({ error: 'The request is too large.' }, 413);
}
const bodyLimitForData = bodyLimit({ maxSize: MAX_BODY_BYTES, onError: tooLarge });
const bodyLimitForPictures = bodyLimit({ maxSize: MAX_PICTURE_BODY_BYTES, onError: tooLarge });

app.use('*', (context, next) => {
    if (PICTURE_UPLOAD_PATH.test(context.req.path)) {
        return bodyLimitForPictures(context, next);
    }
    return bodyLimitForData(context, next);
});

// One place for errors the routes do not handle themselves, always as `{ error }` like
// every other API error. Nearly all of them come from the database, and the frontend
// shows its "database is offline" hint for a 503.
app.onError((error, context) => {
    // Thrown by Hono itself, e.g. 400 for a body that is not valid JSON.
    if (error instanceof HTTPException) {
        return context.json({ error: error.message }, error.status);
    }

    console.error(`${context.req.method} ${context.req.path} failed:`, error);
    return context.json({ error: 'The database is unavailable.' }, 503);
});

// Open pages of the app and the extension reload after every change (ADR 0016).
app.use('*', announceChanges);

app.route('/health', health);
app.route('/videos', videos);
app.route('/albums', albums);
app.route('/artists', artists);
app.route('/members', members);
app.route('/entertainment-channels', entertainmentChannels);
app.route('/idols', idols);
app.route('/images', images);
app.route('/keywords', keywords);
app.route('/new-videos', newVideos);
app.route('/subscriptions', subscriptions);
app.route('/system', system);
app.get('/events', liveEvents);

export default app;