import { useState } from "react";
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
    function handleError() {
        if (quality === "high") {
            setQuality("default");
        } else {
            setQuality("none");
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
            onError={handleError}
        />
    );
}
