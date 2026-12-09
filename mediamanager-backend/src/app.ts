import { Hono } from 'hono';
import { cors } from 'hono/cors';
import links from './links.js';
import albums from './albums.js';
import artists, { idols, members } from './artists.js';
import health from './health.js';
import keywords from './keywords.js';

const app = new Hono();

app.use('*', cors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
}));

app.route('/health', health);
app.route('/links', links);
app.route('/albums', albums);
app.route('/artists', artists);
app.route('/members', members);
app.route('/idols', idols);
app.route('/keywords', keywords);

export default app;