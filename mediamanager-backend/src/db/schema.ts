import { pgTable, text, integer } from 'drizzle-orm/pg-core';
import { timestamps } from './shared.js';

export const linksTable = pgTable('links', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    url: text().notNull().unique(),
    title: text(),
    channelName: text(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
});