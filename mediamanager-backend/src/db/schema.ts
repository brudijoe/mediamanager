import { sql } from 'drizzle-orm';
import { pgTable, text, integer, boolean, timestamp, date, primaryKey, uniqueIndex } from 'drizzle-orm/pg-core';
import { timestamps } from './shared.js';

export const artistsTable = pgTable('artists', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    genre: text(),
    gender: text().notNull().default('mixed'),
    status: text().notNull().default('active'),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('artists_name_unique').on(table.name),
]);

export const membersTable = pgTable('members', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    artistId: integer()
        .notNull()
        .references(() => artistsTable.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    status: text().notNull().default('active'),
    aliases: text().array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('members_artist_name_unique').on(table.artistId, table.name),
]);

export const youtubeChannelsTable = pgTable('youtube_channels', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    artistId: integer()
        .notNull()
        .references(() => artistsTable.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    url: text().notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('youtube_channels_artist_url_unique').on(table.artistId, table.url),
]);

export const linksTable = pgTable('links', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    url: text().notNull().unique(),
    artistId: integer().references(() => artistsTable.id, { onDelete: 'set null' }),
    title: text(),
    description: text(),
    channelName: text(),
    channelId: text('channel_id'),
    publishedAt: date('published_at'),
    englishSubtitles: boolean(),
    subtitleCheckedAt: timestamp('subtitle_checked_at'),
    subtitleNotifiedAt: timestamp('subtitle_notified_at'),
    subtitleCheckFailed: boolean().notNull().default(false),
    refreshAvailableAt: timestamp('refresh_available_at'),
    positionSeconds: integer('position_seconds'),
    durationSeconds: integer('duration_seconds'),
    rating: integer(),
    status: text().notNull().default('to-watch'),
    isCollaboration: boolean().notNull().default(false),
    keywords: text().array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
});

export const linkMembersTable = pgTable('link_members', {
    linkId: integer()
        .notNull()
        .references(() => linksTable.id, { onDelete: 'cascade' }),
    memberId: integer()
        .notNull()
        .references(() => membersTable.id, { onDelete: 'restrict' }),
}, (table) => [
    primaryKey({ columns: [table.linkId, table.memberId] }),
]);

export const videoHighlightsTable = pgTable('video_highlights', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    linkId: integer()
        .notNull()
        .references(() => linksTable.id, { onDelete: 'cascade' }),
    description: text().notNull(),
    positionSeconds: integer('position_seconds').notNull(),
    keywords: text().array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
});

export const videoHighlightMembersTable = pgTable('video_highlight_members', {
    highlightId: integer()
        .notNull()
        .references(() => videoHighlightsTable.id, { onDelete: 'cascade' }),
    memberId: integer()
        .notNull()
        .references(() => membersTable.id, { onDelete: 'restrict' }),
}, (table) => [
    primaryKey({ columns: [table.highlightId, table.memberId] }),
]);

// Keep legacy category tables registered so schema pushes preserve existing rows.
export const mainCategoriesTable = pgTable('main_categories', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('main_categories_name_unique').on(table.name),
]);

export const categoriesTable = pgTable('categories', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    mainCategoryId: integer()
        .notNull()
        .references(() => mainCategoriesTable.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('categories_main_category_name_unique').on(table.mainCategoryId, table.name),
]);

export const subCategoriesTable = pgTable('sub_categories', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    categoryId: integer()
        .notNull()
        .references(() => categoriesTable.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('sub_categories_category_name_unique').on(table.categoryId, table.name),
]);