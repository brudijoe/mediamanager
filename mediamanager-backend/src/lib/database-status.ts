import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';

/** Whether the database answers right now. */
export async function isDatabaseAvailable(): Promise<boolean> {
    try {
        await db.execute(sql`select 1`);
        return true;
    } catch {
        return false;
    }
}
