import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { newVideosTable, subscriptionSeriesTable, subscriptionsTable } from '../db/schema.js';
import { MAX_SERIES, type SeriesRule, applySubscriptionRules, normalizeTitle } from './subscription-rules.js';

/**
 * Hides a series from the Overview, starting from one of its videos, usually a dismissed one. That video is
 * no longer dismissed then: the rule hides it like the others of the series, so it is listed with
 * them and comes back with them when the rule is deleted.
 */
export async function hideSeriesOfVideo(youtubeVideoId: string, name: string): Promise<'saved' | 'not-found' | 'too-many'> {
    return db.transaction(async (transaction) => {
        // Locks the subscription, so a second click waits and then finds the series.
        const [found] = await transaction
            .select({ video: newVideosTable, subscription: subscriptionsTable })
            .from(newVideosTable)
            .innerJoin(subscriptionsTable, eq(subscriptionsTable.youtubeChannelId, newVideosTable.youtubeChannelId))
            .where(eq(newVideosTable.youtubeVideoId, youtubeVideoId))
            .for('update');
        if (!found) {
            return 'not-found';
        }
        const { video, subscription } = found;
        const { youtubeChannelId } = subscription;

        const savedSeries = await transaction
            .select()
            .from(subscriptionSeriesTable)
            .where(eq(subscriptionSeriesTable.youtubeChannelId, youtubeChannelId));
        const known = savedSeries.find((entry) => normalizeTitle(entry.name) === normalizeTitle(name));
        const hiddenSeries: SeriesRule = { name: known?.name ?? name, action: 'hide' };
        if (known) {
            await transaction.update(subscriptionSeriesTable).set(hiddenSeries).where(eq(subscriptionSeriesTable.id, known.id));
        } else if (savedSeries.length >= MAX_SERIES) {
            return 'too-many';
        } else {
            await transaction.insert(subscriptionSeriesTable).values({ ...hiddenSeries, youtubeChannelId });
        }

        const series = [...savedSeries.filter((entry) => entry !== known), hiddenSeries];
        // A text of another series, or a shown series in the same title: then only "dismissed" keeps the video away.
        const isHiddenByRules = !applySubscriptionRules(video, { ...subscription, series }).isShown;
        if (isHiddenByRules) {
            await transaction.update(newVideosTable).set({ dismissedAt: null }).where(eq(newVideosTable.youtubeVideoId, youtubeVideoId));
        }
        return 'saved';
    });
}
