import { useState } from "react";
import type { VideoDto } from "@/types/types";
import { getHighQualityThumbnailUrl } from "@/lib/youtube-thumbnail";

type VideoSummaryProps = {
    video: VideoDto;
};

/**
 * Description cell of the artist videos table: a thumbnail plus the
 * YouTube title, so a video is recognizable without opening it.
 * On phones it is the top of a video card (large thumbnail above the text),
 * from `sm` on a mini thumbnail next to the text.
 */
export function VideoSummary({ video }: VideoSummaryProps) {
    const description = video.description?.trim() || "—";
    const title = video.title?.trim();

    // Centered so the thumbnail lines up with the other table cells, even for long titles.
    return (
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
            <Thumbnail url={video.thumbnailUrl} title={title || "video"} />
            <div className="min-w-0 whitespace-normal">
                <p className="break-words font-semibold sm:font-normal">{description}</p>
                {title && (
                    // Long titles would make the card very tall on phones; three lines are enough to recognize it.
                    <p className="mt-0.5 line-clamp-3 break-words text-xs text-muted-foreground sm:line-clamp-none">
                        {title}
                    </p>
                )}
            </div>
        </div>
    );
}

function Thumbnail({ url, title }: { url: string | null; title: string }) {
    // "high" = large image on phones, "default" = YouTube's normal thumbnail, "none" = nothing loaded.
    const [quality, setQuality] = useState<"high" | "default" | "none">("high");

    // On a phone card a missing image would only leave an empty gray box, so it is hidden there.
    // On larger screens it keeps the same width, so descriptions stay aligned.
    if (!url || quality === "none") {
        return <div aria-hidden="true" className="hidden aspect-video w-16 shrink-0 rounded bg-muted sm:block" />;
    }

    const image = (
        <img
            src={quality === "high" ? getHighQualityThumbnailUrl(url) : url}
            alt={`Thumbnail for ${title}`}
            // Years are collapsed by default, so only load images that are actually shown.
            loading="lazy"
            decoding="async"
            className="aspect-video w-full rounded-lg object-cover sm:rounded"
            // Not every video has a high resolution thumbnail, so try the normal one before giving up.
            onError={() => setQuality(quality === "high" ? "default" : "none")}
        />
    );

    if (quality === "default") {
        return <div className="shrink-0 sm:w-16">{image}</div>;
    }

    // The image fills the whole card width on phones, so it loads the high resolution version there.
    // From `sm` on it is only 64px wide, so the small normal thumbnail is enough.
    return (
        <picture className="block shrink-0 sm:w-16">
            <source media="(min-width: 40rem)" srcSet={url} />
            {image}
        </picture>
    );
}
