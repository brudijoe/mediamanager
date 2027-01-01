import { Hono } from 'hono'
import { desc } from 'drizzle-orm'
import { db } from './db/index.js';
import { backupsTable } from './db/schema.js';
import { isDatabaseAvailable } from './lib/database-status.js';

/**
 * When the newest backup reached the PC (ADR 0030), or null before the first one. Part of the
 * health check, so the header's status dot can warn about an overdue backup on every page.
 */
async function readLastBackupAt(): Promise<string | null> {
    const [latest] = await db.select({ finishedAt: backupsTable.finishedAt })
        .from(backupsTable)
        .orderBy(desc(backupsTable.finishedAt))
        .limit(1);
    if (!latest) {
        return null;
    }
    return latest.finishedAt.toISOString();
}

const app = new Hono()

// Check the local database.
app.get('/', async (context) => {
    const databaseAvailable = await isDatabaseAvailable();
    const database = databaseAvailable ? 'ok' : 'error';
    const status = databaseAvailable ? 'operational' : 'degraded';
    const responseStatus = databaseAvailable ? 200 : 503;

    let lastBackupAt: string | null = null;
    if (databaseAvailable) {
        lastBackupAt = await readLastBackupAt();
    }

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
        lastBackupAt,
    }, responseStatus);
});

export default app;
