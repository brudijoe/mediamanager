import { sql } from 'drizzle-orm';
import { db } from './index.js';

const RETRY_DELAY_MS = 2000;

async function canReachDatabase() {
    try {
        await db.execute(sql`select 1`);
        return true;
    } catch {
        return false;
    }
}

function wait(milliseconds: number) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

type WaitOptions = {
    isReachable?: () => Promise<boolean>;
    delay?: (milliseconds: number) => Promise<unknown>;
    log?: (message: string) => void;
};

// Locally, `npm run dev` may start before Docker Desktop. `tsx watch` restarts the
// backend only when a file changes, so exiting here would leave it down even after
// the database is up. Waiting lets it start on its own once the database answers.
export async function waitForDatabase({
    isReachable = canReachDatabase,
    delay = wait,
    log = console.log,
}: WaitOptions = {}) {
    let hasLoggedWait = false;

    while (!(await isReachable())) {
        if (!hasLoggedWait) {
            log('Database is not reachable yet (is Docker running?). Retrying every 2 seconds…');
            hasLoggedWait = true;
        }
        await delay(RETRY_DELAY_MS);
    }

    if (hasLoggedWait) {
        log('Database is reachable.');
    }
}
