import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
import { AlbumArtist } from "@/components/music/album-artist";
import { AlbumCover } from "@/components/music/album-cover";
import { Badge } from "@/components/ui/badge";
import { formatReleaseDate, releaseTypeLabels } from "@/lib/album";
import { countLabel } from "@/lib/count-label";
import { formatTotalDuration } from "@/lib/format-duration";
import type { AlbumDto } from "@/types/types";

type AlbumHeaderProps = {
    album: AlbumDto;
    /** h4 in an artist's card, h1 on the album's own page. */
    headingLevel: "h1" | "h4";
    /** Left out where the card around it already names the artist. */
    showArtist?: boolean;
};

/**
 * Top of a Listening album and the album page: the cover, and beside it the release type, the title and
 * the facts, so a wide card is filled by cover and title instead of an empty row.
 */
export function AlbumHeader({ album, headingLevel, showArtist = false }: AlbumHeaderProps) {
    const Heading = headingLevel;

    // Wraps by the room it has (like DetailMediaCard): the text moves below the cover only when it
    // would get less than 176px, e.g. on a 320px phone.
    return (
        <div className="flex flex-wrap gap-4">
            <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-40" />
            {/* At the bottom of the cover, like the facts on a record sleeve. */}
            <div className="flex min-w-44 flex-1 flex-col items-start justify-end gap-2">
                <Badge variant="secondary">{releaseTypeLabels[album.type]}</Badge>
                <Heading className="text-2xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
                    {album.title}
                </Heading>
                <MetaLine
                    items={[
                        // Only a real rating: "Not rated" says nothing while the songs are rated below.
                        album.rating !== null && <RatingBadge key="rating" kind="music" rating={album.rating} />,
                        showArtist && <AlbumArtist key="artist" album={album} />,
                        formatReleaseDate(album),
                        countLabel(album.trackCount, "song", "songs"),
                        formatTotalDuration(album.totalDurationSeconds),
                    ]}
                />
            </div>
        </div>
    );
}
