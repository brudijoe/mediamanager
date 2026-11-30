import { Hono } from 'hono'
import { sql } from 'drizzle-orm'
import { db } from './db/index.js';
import { checkSubcheckerHealth } from './lib/subchecker-video-info.js';

export const app = new Hono()

// Check the local database and the remote Subchecker dependency.
app.get('/', async (context) => {
    const [databaseAvailable, subcheckerAvailable] = await Promise.all([
        db.execute(sql`select 1`).then(
            () => true,
            () => false,
        ),
        checkSubcheckerHealth().catch(() => false),
    ]);
    const database = databaseAvailable ? 'ok' : 'error';
    const subchecker = subcheckerAvailable ? 'ok' : 'error';
    const status = databaseAvailable && subcheckerAvailable ? 'operational' : 'degraded';
    const responseStatus = databaseAvailable ? 200 : 503;

    return context.json({
        status,
        checks: {
            api: 'ok',
            database,
            subchecker,
        },
        timestamp: new Date().toISOString(),
    }, responseStatus);
});

export default app;