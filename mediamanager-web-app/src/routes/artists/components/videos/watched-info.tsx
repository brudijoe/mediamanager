import { RewatchBadge } from "@/components/common/rewatch-badge";
import { formatGermanDay } from "@/lib/format-date";
import { lastWatchedAt } from "@/lib/seen-videos";
import type { VideoDto } from "@/types/types";

/** "25.12.2026", or "[3x] last on 25.12.2026" once it was watched again. */
export function WatchedInfo({ video }: { video: Pick<VideoDto, "status" | "watchedAt" | "rewatches"> }) {
    const lastTime = lastWatchedAt(video);
    if (lastTime === null) {
        return null;
    }
    const day = formatGermanDay(lastTime);
    if (video.rewatches.length === 0) {
        return day;
    }
    return <><RewatchBadge count={video.rewatches.length} /> last on {day}</>;
}
