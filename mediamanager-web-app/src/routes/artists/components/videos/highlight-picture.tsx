import { ImageOff, ShieldOff } from "lucide-react";
import { cn } from "cn";
import { sectionIconClassNames } from "@/components/common/section-color";
import type { VideoHighlightDto } from "@/types/types";
import { VideoThumbnail } from "./video-thumbnail";

type HighlightPictureProps = {
    highlight: Pick<VideoHighlightDto, "imageFile">;
    /** No frame of the video can be taken (DRM, ADR 0028): the placeholder says so instead of "yet". */
    framesBlocked: boolean;
    /** Names the picture for screen readers, e.g. the highlight's title. */
    title: string;
    /**
     * Small, in a list row: only the icon, no text, and hidden from screen readers like a
     * missing thumbnail, because the row's link would otherwise start with it.
     */
    compact?: boolean;
    /** A bar of controls lies over the bottom (the card), so the placeholder centers above it. */
    withControls?: boolean;
    /** Width and corners, e.g. "w-20 rounded-md". */
    className?: string;
};

/** What the placeholder says, and how: yellow while a picture can still come, gray when none will. */
function placeholderLook(framesBlocked: boolean) {
    if (framesBlocked) {
        return { Icon: ShieldOff, text: "No picture possible: protected video", circle: "bg-muted-foreground/15 text-muted-foreground" };
    }
    // Like the Highlights card of the artist page.
    return { Icon: ImageOff, text: "No picture of this scene yet", circle: sectionIconClassNames.highlights };
}

/**
 * The picture of a highlight: the frame of its scene the extension took (ADR 0027).
 * Without one, a placeholder like the section cards of the artist page, not the
 * video's thumbnail: that shows another moment, while the picture should show
 * where the scene starts.
 */
export function HighlightPicture({ highlight, framesBlocked, title, compact = false, withControls = false, className }: HighlightPictureProps) {
    if (highlight.imageFile) {
        return <VideoThumbnail url={`/api/images/${highlight.imageFile}`} title={title} className={className} />;
    }

    const { Icon, text, circle } = placeholderLook(framesBlocked);

    return (
        <div
            role={compact ? undefined : "img"}
            aria-label={compact ? undefined : text}
            aria-hidden={compact ? true : undefined}
            className={cn("relative aspect-video shrink-0 bg-muted", className)}
        >
            {/* bottom-12 keeps the icon clear of the controls bar, like the play button on a video's thumbnail. */}
            <div className={cn("absolute inset-x-0 top-0 flex flex-col items-center justify-center gap-2", withControls ? "bottom-12" : "bottom-0")}>
                {/* The icon on a circle of its color at 15 %, like the section cards. */}
                <span className={cn("flex shrink-0 items-center justify-center rounded-full", compact ? "size-8" : "size-12", circle)}>
                    <Icon aria-hidden="true" className={compact ? "size-4" : "size-6"} />
                </span>
                {!compact && <span className="px-2 text-center text-sm text-muted-foreground">{text}</span>}
            </div>
        </div>
    );
}
