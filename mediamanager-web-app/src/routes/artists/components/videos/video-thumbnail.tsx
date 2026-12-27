import { useState, type SyntheticEvent } from "react";
import { cn } from "cn";
import { getHighQualityThumbnailUrl } from "@/lib/youtube-thumbnail";

type VideoThumbnailProps = {
    url: string | null;
    title: string;
    /** Large images (the video page) load YouTube's high resolution version first. */
    highQuality?: boolean;
    /** Width of the image, e.g. "w-20"; the height follows from the 16:9 ratio. */
    className?: string;
};

/**
 * For a missing thumbnail YouTube answers with 404, but sends a small gray image along.
 * The browser shows it and reports "load", not "error". No size we ask for is this small.
 */
function isYouTubePlaceholder(image: HTMLImageElement) {
    return image.naturalWidth === 120 && image.naturalHeight === 90;
}

/** A video's YouTube thumbnail, or a gray box of the same size when there is none. */
export function VideoThumbnail({ url, title, highQuality = false, className }: VideoThumbnailProps) {
    // "high" = large image, "default" = YouTube's normal thumbnail, "none" = nothing could be loaded.
    const [quality, setQuality] = useState<"high" | "default" | "none">(highQuality ? "high" : "default");

    if (!url || quality === "none") {
        return <div aria-hidden="true" className={cn("aspect-video shrink-0 rounded-md bg-muted", className)} />;
    }

    let src = url;
    if (quality === "high") {
        src = getHighQualityThumbnailUrl(url);
    }

    // Not every video has a high resolution thumbnail, so try the normal one before giving up.
    function tryNextQuality() {
        if (quality === "high") {
            setQuality("default");
        } else {
            setQuality("none");
        }
    }

    function handleLoad(event: SyntheticEvent<HTMLImageElement>) {
        if (isYouTubePlaceholder(event.currentTarget)) {
            tryNextQuality();
        }
    }

    return (
        <img
            src={src}
            alt={`Thumbnail for ${title}`}
            // Years are collapsed by default, so only load images that are actually shown.
            loading="lazy"
            decoding="async"
            className={cn("aspect-video shrink-0 rounded-md object-cover", className)}
            onLoad={handleLoad}
            onError={tryNextQuality}
        />
    );
}
