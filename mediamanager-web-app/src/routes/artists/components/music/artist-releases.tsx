import { useState } from "react";
import { useLocation } from "react-router";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { LinkBox } from "@/components/common/link-box";
import { AlbumCover } from "@/components/music/album-cover";
import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
import { LinkRow, RowList } from "@/components/common/row-list";
import { Badge } from "@/components/ui/badge";
import {
    countSkippedTracks,
    formatReleaseDate,
    groupAlbumsByYear,
    releaseTypeLabels,
    songsOf,
} from "@/lib/album";
import { averageRating } from "@/lib/average-rating";
import { countLabel } from "@/lib/count-label";
import { albumPath, artistYearPath } from "@/lib/slug";
import type { AlbumDto } from "@/types/types";

/** "[6.7] · 5 releases · 42 songs": the average of all songs, then the counts of the Music card on the artist page. */
function ReleasesMeta({ albums }: { albums: AlbumDto[] }) {
    const rating = averageRating(songsOf(albums));
    const songCount = albums.reduce((sum, album) => sum + album.trackCount, 0);
    return (
        <MetaLine
            items={[
                rating !== null && <RatingBadge key="rating" kind="music" rating={rating} />,
                countLabel(albums.length, "release", "releases"),
                countLabel(songCount, "song", "songs"),
            ]}
        />
    );
}

/** One release: "[6.6] · [Album] · 11.10.2024 · 1 song skipped"; rating and skipped songs only when there are any. */
// artistName is our artist's name: the URL needs it, and YouTube may spell the artist differently.
function ReleaseRow({ artistName, album }: { artistName: string; album: AlbumDto }) {
    const skippedCount = countSkippedTracks(album.tracks);
    return (
        <LinkRow
            to={albumPath(artistName, album.releaseYear, album.id)}
            picture={<AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-12" />}
            title={album.title}
            meta={[
                album.rating !== null && <RatingBadge key="rating" kind="music" rating={album.rating} />,
                <Badge key="type" variant="secondary">{releaseTypeLabels[album.type]}</Badge>,
                formatReleaseDate(album),
                skippedCount > 0 && `${countLabel(skippedCount, "song", "songs")} skipped`,
            ]}
        />
    );
}

type ArtistReleasesProps = {
    artistName: string;
    /** The artist's listened albums that match the filters. */
    albums: AlbumDto[];
};

/** Releases as short rows, newest first. */
export function ReleaseList({ artistName, albums, label }: ArtistReleasesProps & { label: string }) {
    return (
        <RowList label={label}>
            {albums.map((album) => <ReleaseRow key={album.id} artistName={artistName} album={album} />)}
        </RowList>
    );
}

/**
 * The artist's releases: first all of them in one box, then one link per year, like the videos.
 * A year opens its own page, which the breadcrumb of an album leads back to.
 */
export function ArtistReleases({ artistName, albums }: ArtistReleasesProps) {
    const location = useLocation();
    const [allOpen, setAllOpen] = useState(false);

    const groups = groupAlbumsByYear(albums);
    // The groups are already newest first, so flattening them keeps that order.
    const allAlbums = groups.flatMap((group) => group.albums);

    return (
        <div className="space-y-3">
            <CollapsibleBox
                title="All releases"
                meta={<ReleasesMeta albums={allAlbums} />}
                label={`All releases (${allAlbums.length})`}
                open={allOpen}
                onOpenChange={setAllOpen}
            >
                <ReleaseList artistName={artistName} albums={allAlbums} label={`All ${artistName} releases`} />
            </CollapsibleBox>

            {groups.map((group) => {
                const year = String(group.year);
                return (
                    <LinkBox
                        key={year}
                        title={year}
                        meta={<ReleasesMeta albums={group.albums} />}
                        label={`${year} releases (${group.albums.length})`}
                        // The search keeps the filters, so the year opens filtered the same way.
                        to={artistYearPath(artistName, "music", year) + location.search}
                    />
                );
            })}
        </div>
    );
}
