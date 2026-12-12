import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// When the database goes away (e.g. Docker is stopped), pg emits an 'error'
// event for idle connections. Without a listener Node treats it as unhandled
// and the whole backend crashes, so it stays down even after the database is
// back. The pool drops the broken connection and opens a new one on the next
// query, so logging is all we need to do here.
pool.on('error', (error) => {
    console.error('Lost an idle database connection:', error.message);
});

export const db = drizzle({ client: pool });
