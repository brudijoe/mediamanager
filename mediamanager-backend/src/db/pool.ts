import { Pool } from 'pg';

// In its own file so the test can check the pool while the other tests
// replace src/db/index.ts with PGlite.
export function createPool(connectionString: string | undefined): Pool {
    const pool = new Pool({ connectionString });

    // When the database goes away (e.g. Docker is stopped), pg emits an 'error'
    // event for idle connections. Without a listener Node treats it as unhandled
    // and the whole backend crashes, so it stays down even after the database is
    // back. The pool drops the broken connection and opens a new one on the next
    // query, so logging is all we need to do here.
    pool.on('error', (error) => {
        console.error('Lost an idle database connection:', error.message);
    });

    return pool;
}
