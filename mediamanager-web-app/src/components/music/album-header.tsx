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
    /** h3 on a card in a list, h1 on the album's own page. */
    headingLevel?: "h1" | "h3";
    /** The small version for the To-Listen cards: small cover and title, and only the artist below it. */
    compact?: boolean;
};

/**
 * Top of the album cards and the album page: the cover, and beside it the release type, the title and the artist.
 * The Listening card shows it large, with release date, song count and length next to the
 * artist, so a wide card is filled by cover and title instead of an empty row. To-Listen shows
 * it small, with only the artist.
 */
export function AlbumHeader({ album, headingLevel = "h3", compact = false }: AlbumHeaderProps) {
    const Heading = headingLevel;
    const metaItems = [
        <AlbumArtist key="artist" album={album} />,
        formatReleaseDate(album),
        countLabel(album.trackCount, "song", "songs"),
    ];

    if (compact) {
        // The cover always stays left: it is small, and the text wraps beside it even at 320px.
        return (
            <div className="flex gap-3">
                {/* 112px: as wide as the status select below it, which needs that room for "To-Listen". */}
                <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-28" />
                {/* At the bottom of the cover, like on the Listening card. */}
                <div className="flex min-w-0 flex-1 flex-col items-start justify-end gap-1">
                    <Badge variant="secondary">{releaseTypeLabels[album.type]}</Badge>
                    {/* Larger than the artist below it, so the title reads first. */}
                    <Heading className="text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{album.title}</Heading>
                    {/* Only the artist: with date and song count the line wrapped in the narrow column. */}
                    <span className="text-sm">
                        <AlbumArtist album={album} />
                    </span>
                </div>
            </div>
        );
    }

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
                        ...metaItems,
                        formatTotalDuration(album.totalDurationSeconds),
                    ]}
                />
            </div>
        </div>
    );
}
