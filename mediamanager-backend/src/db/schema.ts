import { sql } from 'drizzle-orm';
import { pgTable, text, integer, boolean, timestamp, date, primaryKey, index, uniqueIndex, check } from 'drizzle-orm/pg-core';
import { timestamps } from './shared.js';
import { KEYWORD_GROUPS } from '../lib/keywords.js';

export const artistsTable = pgTable('artists', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    // 'group', 'band' (plays instruments, e.g. QWER) or 'solo'.
    type: text().notNull().default('group'),
    gender: text().notNull().default('mixed'),
    status: text().notNull().default('active'),
    // Saved only for its music, so it needs no members, videos or highlights (ADR 0043). It can still have saved ones (ADR 0048).
    isMusicOnly: boolean('is_music_only').notNull().default(false),
    // Shown as the year on the "Related" tab; filled from kprofiles profiles.
    debutDate: date('debut_date'),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('artists_name_unique').on(table.name),
]);

// One real person. A member row is one membership of an idol in an artist, so
// the same idol can be in several artists (e.g. IZ*ONE and later IVE).
export const idolsTable = pgTable('idols', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
});

export const membersTable = pgTable('members', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    artistId: integer()
        .notNull()
        .references(() => artistsTable.id, { onDelete: 'restrict' }),
    // Nullable, so members that are not linked to an idol yet stay valid.
    idolId: integer().references(() => idolsTable.id, { onDelete: 'set null' }),
    name: text().notNull(),
    status: text().notNull().default('active'),
    aliases: text().array().notNull().default(sql`'{}'::text[]`),
    // The link the picture was downloaded from, so the edit dialog can show it again.
    imageSourceUrl: text(),
    // The downloaded picture on the Pi (src/lib/images.ts), e.g. "members/<uuid>.jpg".
    imageFile: text(),
    // Which part of the picture the round avatar shows, as CSS object-position in percent.
    // Most profile photos are portraits with the face in the upper part, so y starts at 25.
    imageFocusX: integer().notNull().default(50),
    imageFocusY: integer().notNull().default(25),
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
    // 'official' (the artist's own channel, its picture shows in the artist list),
    // 'music' (the artist on YouTube Music, ADR 0043), 'fan' (e.g. a fan channel with subtitles)
    // or 'member' (run by one or more members).
    type: text().notNull().default('official'),
    // YouTube's own id ("UC…"), which its videos carry, too (ADR 0046). Null while YouTube has not told it.
    youtubeChannelId: text('youtube_channel_id'),
    // Channel picture from the YouTube Data API, stored on the Pi (src/lib/images.ts),
    // e.g. "channels/<uuid>.jpg". Null when the API or the picture was not reachable.
    imageFile: text(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('youtube_channels_artist_url_unique').on(table.artistId, table.url),
]);

// Who runs a 'member' channel: one member up to the whole group. Empty while nobody
// has been chosen yet; other channel types never have rows here (ADR 0032).
export const youtubeChannelMembersTable = pgTable('youtube_channel_members', {
    channelId: integer()
        .notNull()
        .references(() => youtubeChannelsTable.id, { onDelete: 'cascade' }),
    memberId: integer()
        .notNull()
        .references(() => membersTable.id, { onDelete: 'restrict' }),
}, (table) => [
    primaryKey({ columns: [table.channelId, table.memberId] }),
]);

// Channels outside "Artists", e.g. variety shows (ADR 0035). Their videos are found by
// `youtubeChannelId`, which every video saves as `channelId`, so nothing has to be assigned.
export const entertainmentChannelsTable = pgTable('entertainment_channels', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    url: text().notNull(),
    // YouTube's own id ("UC…"); it stays the same when the channel changes its name or handle.
    youtubeChannelId: text('youtube_channel_id').notNull(),
    // The channel's picture on the Pi, like youtubeChannelsTable.imageFile.
    imageFile: text(),
    // 'active' or 'inactive' (it uploads nothing new), like artistsTable.status.
    status: text().notNull().default('active'),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('entertainment_channels_youtube_channel_id_unique').on(table.youtubeChannelId),
]);

// Videos that belong together, e.g. the episodes of a series (ADR 0051). Only the link: it has no name.
export const videoGroupsTable = pgTable('video_groups', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    createdAt: timestamps.createdAt,
});

export const videosTable = pgTable('videos', {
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
    // Watched, but deliberately not rated, like a skipped song (ADR 0019). Never has a rating.
    skipped: boolean().notNull().default(false),
    // 'to-watch', 'watching', 'watched' (in the artist's collection) or 'archived'
    // (seen, nothing special, no artist needed; ADR 0034).
    status: text().notNull().default('to-watch'),
    // When it was marked as watched or archived for the first time, for looking back on a year (ADR 0033).
    // Null for videos watched before this column existed.
    watchedAt: timestamp('watched_at'),
    isCollaboration: boolean().notNull().default(false),
    keywords: text().array().notNull().default(sql`'{}'::text[]`),
    // The extension cannot take frames of this video (DRM), so its highlights get no
    // picture (ADR 0028). Cleared when a frame is saved after all.
    framesBlocked: boolean().notNull().default(false),
    // The videos it belongs together with; null for most.
    groupId: integer('group_id').references(() => videoGroupsTable.id, { onDelete: 'set null' }),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    index('videos_group_id_index').on(table.groupId),
    check('videos_skipped_without_rating', sql`NOT (${table.skipped} AND ${table.rating} IS NOT NULL)`),
]);

// Every time a video was watched again (ADR 0039). The first time is videosTable.watchedAt.
export const videoRewatchesTable = pgTable('video_rewatches', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    videoId: integer()
        .notNull()
        .references(() => videosTable.id, { onDelete: 'cascade' }),
    watchedAt: timestamp('watched_at').notNull().defaultNow(),
}, (table) => [
    index('video_rewatches_video_id_index').on(table.videoId),
]);

export const videoMembersTable = pgTable('video_members', {
    videoId: integer()
        .notNull()
        .references(() => videosTable.id, { onDelete: 'cascade' }),
    memberId: integer()
        .notNull()
        .references(() => membersTable.id, { onDelete: 'restrict' }),
}, (table) => [
    primaryKey({ columns: [table.videoId, table.memberId] }),
]);

export const videoHighlightsTable = pgTable('video_highlights', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    videoId: integer()
        .notNull()
        .references(() => videosTable.id, { onDelete: 'cascade' }),
    // Optional: without one, the app names the highlight after its members and keywords.
    description: text(),
    positionSeconds: integer('position_seconds').notNull(),
    // End of the scene; null for highlights saved before ranges existed.
    endSeconds: integer('end_seconds'),
    // Optional 1 to 10, without "skipped": whoever marks a scene liked it (ADR 0026).
    rating: integer(),
    keywords: text().array().notNull().default(sql`'{}'::text[]`),
    // A frame of the scene, taken by the extension and kept on the Pi (ADR 0027).
    // Null until one is taken; the app then shows the video's thumbnail.
    imageFile: text(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
});

// Keywords for videos and highlights, e.g. "funny". Videos and highlights store
// the keyword names in their own `keywords` array, so a rename or delete has to
// update those arrays too (see keywords.ts).
export const keywordsTable = pgTable('keywords', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    // Where the keyword is offered (ADR 0036). Those from before the groups are about people.
    groups: text({ enum: KEYWORD_GROUPS }).array().notNull().default(['artists']),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('keywords_name_unique').on(table.name),
]);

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

// Albums also cover EPs and singles (see `type`), imported from YouTube Music.
export const albumsTable = pgTable('albums', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    // Set when the album moves to "listened" (like videos.artistId), or right away
    // when it is imported from an artist's discography.
    artistId: integer().references(() => artistsTable.id, { onDelete: 'set null' }),
    // Artist as shown by YouTube Music, so "to-listen" albums can show it before
    // they are assigned to an artist.
    artistName: text().notNull(),
    youtubeArtistChannelId: text('youtube_artist_channel_id'),
    title: text().notNull(),
    type: text().notNull(),
    // YouTube Music only knows the year; the exact date is optional.
    releaseDate: date('release_date'),
    releaseYear: integer('release_year').notNull(),
    coverUrl: text('cover_url'),
    youtubeBrowseId: text('youtube_browse_id').notNull().unique(),
    youtubePlaylistId: text('youtube_playlist_id'),
    status: text().notNull().default('to-listen'),
    // When it was marked as listened for the first time, like videos.watchedAt.
    listenedAt: timestamp('listened_at'),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
});

export const albumTracksTable = pgTable('album_tracks', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    albumId: integer()
        .notNull()
        .references(() => albumsTable.id, { onDelete: 'cascade' }),
    // Original track number; gaps stay after deleting a track (e.g. a remix).
    position: integer().notNull(),
    title: text().notNull(),
    videoId: text('video_id').notNull(),
    durationSeconds: integer('duration_seconds'),
    // An official music video instead of the audio track; usually only the title songs.
    // null = not loaded yet: albums saved before this column are filled once at startup
    // (src/lib/music-video-backfill.ts). The API reports null as false.
    hasMusicVideo: boolean('has_music_video'),
    rating: integer(),
    // Heard, but deliberately not rated (e.g. the beat is not my taste). Never has a rating.
    skipped: boolean().notNull().default(false),
    // The song came from the music folder on the PC, so it is one of the favorites (ADR 0042).
    // Stays true for good; the app shows "Imported" only until the song is rated or skipped.
    fromPc: boolean('from_pc').notNull().default(false),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
}, (table) => [
    uniqueIndex('album_tracks_album_position_unique').on(table.albumId, table.position),
    check('album_tracks_skipped_without_rating', sql`NOT (${table.skipped} AND ${table.rating} IS NOT NULL)`),
]);

// One row per finished backup: invoke-backup.ps1 on the PC reports it once the dump and the
// pictures are saved there, so the System page can tell when a backup is overdue (ADR 0030).
export const backupsTable = pgTable('backups', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    finishedAt: timestamp('finished_at').defaultNow().notNull(),
});

// Legacy category tables, no longer used by the app. They stay here because
// removing them would make `db:generate` create a migration that drops them
// together with their rows.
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

// Channels whose new videos show on the Overview (ADR 0053). The channel itself is in
// youtubeChannelsTable or entertainmentChannelsTable, so there is no foreign key;
// deleteUnusedSubscriptions (src/lib/subscriptions.ts) removes those whose channel is gone.
export const subscriptionsTable = pgTable('subscriptions', {
    youtubeChannelId: text('youtube_channel_id').primaryKey(),
    // What happens to videos of no series below: filtered by 'length', all shown or all hidden.
    everythingElse: text('everything_else', { enum: ['length', 'show', 'hide'] }).notNull().default('length'),
    // Limits for 'length', 5 to 50 minutes at first; null = no limit.
    minSeconds: integer('min_seconds').default(5 * 60),
    maxSeconds: integer('max_seconds').default(50 * 60),
    // Null until the first check.
    lastCheckedAt: timestamp('last_checked_at'),
    lastCheckFailed: boolean('last_check_failed').notNull().default(false),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
});

// Series that are shown or hidden whatever their length, found by a text in the title, e.g. "SIGNAL".
export const subscriptionSeriesTable = pgTable('subscription_series', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    youtubeChannelId: text('youtube_channel_id')
        .notNull()
        .references(() => subscriptionsTable.youtubeChannelId, { onDelete: 'cascade' }),
    name: text().notNull(),
    action: text({ enum: ['show', 'hide'] }).notNull(),
}, (table) => [
    // Upper and lower case do not matter in a title, so "signal" would be the same series.
    uniqueIndex('subscription_series_channel_name_unique').on(table.youtubeChannelId, sql`lower(${table.name})`),
]);

// The subscribed channels' videos of the last 30 days, shown or not: the rules are applied on every
// read, so a changed rule also counts for them.
export const newVideosTable = pgTable('new_videos', {
    youtubeVideoId: text('youtube_video_id').primaryKey(),
    youtubeChannelId: text('youtube_channel_id')
        .notNull()
        .references(() => subscriptionsTable.youtubeChannelId, { onDelete: 'cascade' }),
    title: text().notNull(),
    publishedAt: timestamp('published_at').notNull(),
    // Null while YouTube does not tell it, e.g. before a premiere.
    durationSeconds: integer('duration_seconds'),
    // The user does not want it. The row stays, or the next check would bring the video back.
    dismissedAt: timestamp('dismissed_at'),
    // Null while YouTube was not asked yet, or could not tell.
    englishSubtitles: boolean('english_subtitles'),
    subtitleCheckedAt: timestamp('subtitle_checked_at'),
    subtitleCheckFailed: boolean('subtitle_check_failed').notNull().default(false),
    // The end of the cooldown after the user asked to check it again.
    refreshAvailableAt: timestamp('refresh_available_at'),
}, (table) => [
    index('new_videos_youtube_channel_id_index').on(table.youtubeChannelId),
]);
