import { Hono } from 'hono'
import { sql } from 'drizzle-orm'
import { db } from './db/index.js';

const app = new Hono()

// Check the local database.
app.get('/', async (context) => {
    const databaseAvailable = await db.execute(sql`select 1`).then(
        () => true,
        () => false,
    );
    const database = databaseAvailable ? 'ok' : 'error';
    const status = databaseAvailable ? 'operational' : 'degraded';
    const responseStatus = databaseAvailable ? 200 : 503;

    return context.json({
        status,
        checks: {
            api: 'ok',
            database,
        },
        timestamp: new Date().toISOString(),
        // Set by the Docker image build (docker-images.yml), so the status page tells which
        // commit runs on the Pi. Here and not in /system, so it shows while the database is down.
        commit: process.env.APP_COMMIT || null,
    }, responseStatus);
});

export default app;