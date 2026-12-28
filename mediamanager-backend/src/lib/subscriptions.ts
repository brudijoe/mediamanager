import { and, asc, eq, isNotNull, ne, notExists } from 'drizzle-orm';
import { db } from '../db/index.js';
import { artistsTable, entertainmentChannelsTable, subscriptionsTable, youtubeChannelsTable } from '../db/schema.js';

type ChannelType = typeof youtubeChannelsTable.$inferSelect['type'];

export type SubscribableChannel = {
    youtubeChannelId: string;
    name: string;
    url: string;
    imageFile: string | null;
    /** Whose channel it is, more than one when it is saved for several; empty for Entertainment. */
    artists: Array<{ id: number; name: string; channelType: ChannelType }>;
};

// YouTube Music has only releases, which come through "Import releases".
const hasVideos = ne(youtubeChannelsTable.type, 'music');

/** Every saved channel that can be subscribed to, once each, by name. */
export async function loadSubscribableChannels(): Promise<SubscribableChannel[]> {
    const [artistChannels, entertainmentChannels] = await Promise.all([
        db.select({ channel: youtubeChannelsTable, artist: { id: artistsTable.id, name: artistsTable.name } })
            .from(youtubeChannelsTable)
            .innerJoin(artistsTable, eq(artistsTable.id, youtubeChannelsTable.artistId))
            .where(and(hasVideos, isNotNull(youtubeChannelsTable.youtubeChannelId)))
            .orderBy(asc(youtubeChannelsTable.id)),
        db.select().from(entertainmentChannelsTable),
    ]);

    const channels = new Map<string, SubscribableChannel>();
    for (const { channel, artist: { id, name } } of artistChannels) {
        const youtubeChannelId = channel.youtubeChannelId!;
        // Per artist: the official channel of one can be saved as a fan channel of another.
        const artist = { id, name, channelType: channel.type };
        const known = channels.get(youtubeChannelId);
        if (known) {
            known.artists.push(artist);
        } else {
            channels.set(youtubeChannelId, {
                youtubeChannelId,
                name: channel.name,
                url: channel.url,
                imageFile: channel.imageFile,
                artists: [artist],
            });
        }
    }
    for (const { youtubeChannelId, name, url, imageFile } of entertainmentChannels) {
        if (!channels.has(youtubeChannelId)) {
            channels.set(youtubeChannelId, { youtubeChannelId, name, url, imageFile, artists: [] });
        }
    }
    return [...channels.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Deletes the subscriptions whose channel can no longer be subscribed to, with their series and new videos.
 * Call it after a channel was deleted or edited. It looks at all channels, because
 * the same one can be saved for two artists.
 */
export async function deleteUnusedSubscriptions(database: Pick<typeof db, 'select' | 'delete'>): Promise<void> {
    const artistChannels = database
        .select({ id: youtubeChannelsTable.id })
        .from(youtubeChannelsTable)
        .where(and(hasVideos, eq(youtubeChannelsTable.youtubeChannelId, subscriptionsTable.youtubeChannelId)));
    const entertainmentChannels = database
        .select({ id: entertainmentChannelsTable.id })
        .from(entertainmentChannelsTable)
        .where(eq(entertainmentChannelsTable.youtubeChannelId, subscriptionsTable.youtubeChannelId));

    await database
        .delete(subscriptionsTable)
        .where(and(notExists(artistChannels), notExists(entertainmentChannels)));
}
