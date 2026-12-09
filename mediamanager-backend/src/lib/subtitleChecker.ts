import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.js';
import { linksTable } from '../db/schema.js';
import { sendNotification } from './notify.js';
import { hasEnglishSubtitlesInTitle } from './title-subtitles.js';
import { fetchYouTubeVideoInfo } from './youtube-video-info.js';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const notificationsInFlight = new Set<number>();

async function notifyAvailableSubtitles(link: typeof linksTable.$inferSelect): Promise<void> {
    // Subtitles named in the title were there from the start, so there is
    // nothing new to tell the user.
    if (hasEnglishSubtitlesInTitle(link.title)) {
        return;
    }

    if (
        link.englishSubtitles !== true
        || link.subtitleCheckFailed
        || link.subtitleNotifiedAt
        || notificationsInFlight.has(link.id)
    ) {
        return;
    }

    notificationsInFlight.add(link.id);
    try {
        try {
            await sendNotification({
                title: link.title ?? '',
                channelName: link.channelName,
                url: link.url,
            });
        } catch (error) {
            console.error(`Could not send subtitle notification for link ${link.id}:`, error);
            return;
        }

        try {
            await db
                .update(linksTable)
                .set({ subtitleNotifiedAt: new Date() })
                .where(and(
                    eq(linksTable.id, link.id),
                    isNull(linksTable.subtitleNotifiedAt),
                ))
                .returning();
        } catch (error) {
            console.error(`Could not record subtitle notification for link ${link.id}:`, error);
        }
    } catch (error) {
        console.error(`Could not process subtitle notification for link ${link.id}:`, error);
    } finally {
        notificationsInFlight.delete(link.id);
    }
}

export async function checkLink(id: number) {
    const [link] = await db
        .select()
        .from(linksTable)
        .where(eq(linksTable.id, id))
        .limit(1);

    if (!link) return null;

    let info: Awaited<ReturnType<typeof fetchYouTubeVideoInfo>>;
    try {
        info = await fetchYouTubeVideoInfo(link.url);
    } catch (error) {
        await db
            .update(linksTable)
            .set({ subtitleCheckFailed: true })
            .where(eq(linksTable.id, id));
        throw error;
    }

    const [checkedLink] = await db
        .update(linksTable)
        .set({
            title: info.title ?? link.title,
            channelName: info.channelName ?? link.channelName,
            englishSubtitles: info.englishSubtitles || hasEnglishSubtitlesInTitle(info.title ?? link.title),
            // Uploaders can change this setting, so the regular check keeps it up to date.
            // Keep the known value when YouTube leaves the field out.
            playableInEmbed: info.playableInEmbed ?? link.playableInEmbed,
            subtitleCheckedAt: new Date(),
            subtitleCheckFailed: false,
        })
        .where(eq(linksTable.id, id))
        .returning();

    if (checkedLink) await notifyAvailableSubtitles(checkedLink);
    return checkedLink ?? null;
}

let isChecking = false;

async function checkAllLinks(): Promise<void> {
    if (isChecking) return;
    isChecking = true;

    try {
        const links = await db.select({ id: linksTable.id }).from(linksTable);

        for (const link of links) {
            try {
                await checkLink(link.id);
            } catch (error) {
                console.error(`Could not check link ${link.id}:`, error);
            }
        }
    } catch (error) {
        console.error('Could not load links for subtitle checks:', error);
    } finally {
        isChecking = false;
    }
}

export function startSubtitleChecker(): void {
    void checkAllLinks();
    setInterval(() => void checkAllLinks(), SIX_HOURS_MS).unref();
}
