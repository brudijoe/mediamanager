import { cn } from "cn";
import { DetailFacts } from "@/components/common/detail-card";
import { AlbumCover } from "@/components/music/album-cover";
import { AlbumFactRows } from "@/components/music/album-fact-rows";
import { TrackList } from "@/components/music/track-list";
import type { AlbumDto } from "@/types/types";

// Full class strings, so Tailwind finds them in the source.
// The facts are only as wide as they need (at most 32rem), the songs get the rest: so a wider
// screen only widens the space inside the song rows, and the gap to the facts stays the same.
const besideClassNames = {
    // The album page has the full width.
    lg: "lg:grid-cols-[fit-content(32rem)_minmax(0,1fr)] lg:items-start lg:gap-6",
    // The Listening card shares the width with the To-Listen column.
    xl: "xl:grid-cols-[fit-content(32rem)_minmax(0,1fr)] xl:items-start xl:gap-6",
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
