import { cn } from "cn";
import { DetailFacts } from "@/components/common/detail-card";
import { AlbumCover } from "@/components/music/album-cover";
import { AlbumFactRows } from "@/components/music/album-fact-rows";
import { TrackList } from "@/components/music/track-list";
import type { AlbumDto } from "@/types/types";

// Full class strings, so Tailwind finds them in the source.
const besideClassNames = {
    // The album page has the full width.
    lg: "lg:grid-cols-2 lg:items-start lg:gap-6",
    // The Listening card shares the width with the To-Listen column.
    xl: "xl:grid-cols-2 xl:items-start xl:gap-6",
};

type AlbumFactsAndSongsProps = {
    album: AlbumDto;
    /** From this breakpoint the songs sit right of the facts; below it they sit underneath. */
    songsBesideFrom: "lg" | "xl";
    /** Leave out where a status select already shows it, e.g. on the Listening card. */
    showStatus?: boolean;
};

/**
 * Cover, facts and songs of an album. The album page and the Listening card both use it,
 * so an album looks the same everywhere.
 */
export function AlbumFactsAndSongs({ album, songsBesideFrom, showStatus = true }: AlbumFactsAndSongsProps) {
    return (
        <div className={cn("grid gap-4", besideClassNames[songsBesideFrom])}>
            <DetailFacts media={<AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-40" />}>
                <AlbumFactRows album={album} showStatus={showStatus} />
            </DetailFacts>
            <TrackList album={album} />
        </div>
    );
}
