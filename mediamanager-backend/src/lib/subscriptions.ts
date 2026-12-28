import { and, eq, notExists } from 'drizzle-orm';
import type { db } from '../db/index.js';
import { entertainmentChannelsTable, subscriptionsTable, youtubeChannelsTable } from '../db/schema.js';

/**
 * Deletes the subscriptions whose channel is no longer saved, with their series and new videos.
 * Call it after a channel was deleted or its link changed. It looks at all channels, because
 * the same one can be saved for two artists.
 */
export async function deleteUnusedSubscriptions(database: Pick<typeof db, 'select' | 'delete'>): Promise<void> {
    const artistChannels = database
        .select({ id: youtubeChannelsTable.id })
        .from(youtubeChannelsTable)
        .where(eq(youtubeChannelsTable.youtubeChannelId, subscriptionsTable.youtubeChannelId));
    const entertainmentChannels = database
        .select({ id: entertainmentChannelsTable.id })
        .from(entertainmentChannelsTable)
        .where(eq(entertainmentChannelsTable.youtubeChannelId, subscriptionsTable.youtubeChannelId));

    await database
        .delete(subscriptionsTable)
        .where(and(notExists(artistChannels), notExists(entertainmentChannels)));
}
