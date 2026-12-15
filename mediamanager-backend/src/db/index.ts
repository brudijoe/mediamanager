import { drizzle } from 'drizzle-orm/node-postgres';
import { createPool } from './pool.js';

export const db = drizzle({ client: createPool(process.env.DATABASE_URL) });
