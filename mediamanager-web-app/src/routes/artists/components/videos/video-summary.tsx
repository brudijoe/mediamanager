import { useState } from "react";
import type { LinkDto } from "@/types/types";

type VideoSummaryProps = {
    link: LinkDto;
};

/**
 * Description cell of the artist videos table: a mini thumbnail plus the
 * YouTube title, so a video is recognizable without opening it.
 */
export function VideoSummary({ link }: VideoSummaryProps) {
    const description = link.description?.trim() || "—";
    const title = link.title?.trim();

    // Centered so the thumbnail lines up with the other table cells, even for long titles.
    return (
        <div className="flex min-w-0 items-center gap-3">
            <MiniThumbnail url={link.thumbnailUrl} title={title || "video"} />
            <div className="min-w-0 whitespace-normal">
                <p className="break-words">{description}</p>
                {title && (
                    <p className="mt-0.5 break-words text-xs text-muted-foreground">{title}</p>
                )}
            </div>
        </div>
    );
}

function MiniThumbnail({ url, title }: { url: string | null; title: string }) {
    const [failed, setFailed] = useState(false);

    // Keep the same width without an image, so descriptions stay aligned.
    if (!url || failed) {
        return <div aria-hidden="true" className="aspect-video w-16 shrink-0 rounded bg-muted" />;
    }

    return (
        <img
            src={url}
            alt={`Thumbnail for ${title}`}
            // Years are collapsed by default, so only load images that are actually shown.
            loading="lazy"
            decoding="async"
            className="aspect-video w-16 shrink-0 rounded object-cover"
            onError={() => setFailed(true)}
        />
    );
}
