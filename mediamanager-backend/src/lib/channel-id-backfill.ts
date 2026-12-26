import { eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.js';
import { youtubeChannelsTable } from '../db/schema.js';
import { broadcastChanged } from './live-updates.js';
import { fetchYouTubeDataApiChannelId } from './youtube-data-api.js';

/**
 * Artists' channels saved before their YouTube id was stored (ADR 0046) have none. Links with an
 * id need no request, a handle one each. A channel YouTube does not answer for keeps null and is
 * tried again at the next start.
 */
export async function backfillChannelIds(): Promise<void> {
    const channels = await db
        .select({ id: youtubeChannelsTable.id, url: youtubeChannelsTable.url })
        .from(youtubeChannelsTable)
        .where(isNull(youtubeChannelsTable.youtubeChannelId));

    let hasChanged = false;
    for (const channel of channels) {
        try {
            const youtubeChannelId = await fetchYouTubeDataApiChannelId(channel.url);
            if (youtubeChannelId) {
                await db.update(youtubeChannelsTable).set({ youtubeChannelId }).where(eq(youtubeChannelsTable.id, channel.id));
                hasChanged = true;
            }
        } catch (error) {
            console.error(`Could not load the YouTube id of channel ${channel.id}:`, error);
        }
    }
    if (hasChanged) {
        broadcastChanged();
    }
}
