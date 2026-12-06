import { useState } from "react";
import { Disc3 } from "lucide-react";
import { cn } from "@/lib/utils";

type AlbumCoverProps = {
    coverUrl: string | null;
    title: string;
    /** Size classes, e.g. "size-12" or "size-24". */
    className?: string;
};

/** Square album cover with a placeholder when YouTube has no image. */
export function AlbumCover({ coverUrl, title, className }: AlbumCoverProps) {
    const [failed, setFailed] = useState(false);

    if (!coverUrl || failed) {
        return (
            <div
                role="img"
                aria-label={`No cover for ${title}`}
                className={cn("flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground", className)}
            >
                <Disc3 aria-hidden="true" className="size-1/2" />
            </div>
        );
    }

    return (
        <img
            src={coverUrl}
            alt={`Cover of ${title}`}
            loading="lazy"
            decoding="async"
            // Google's image server refuses covers requested with a localhost referrer
            // (Chrome reports ERR_BLOCKED_BY_ORB).
            referrerPolicy="no-referrer"
            className={cn("shrink-0 rounded-md object-cover", className)}
            onError={() => setFailed(true)}
        />
    );
}
