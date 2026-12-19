import { useState } from "react";
import { Link, useLocation } from "react-router";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { LinkBox } from "@/components/common/link-box";
import { AlbumCover } from "@/components/music/album-cover";
import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
import { Badge } from "@/components/ui/badge";
import {
    countSkippedTracks,
    formatReleaseDate,
    groupAlbumsByYear,
    releaseCountLabel,
    releaseTypeLabels,
    skippedSongsLabel,
    songCountLabel,
} from "@/lib/album";
import { albumPath, artistYearPath } from "@/lib/slug";
import type { AlbumDto } from "@/types/types";

/** "[Album] · 11.10.2024 · 1 song skipped · [6.6]"; skipped and rating only when there are any, the rating always last. */
function ReleaseMeta({ album }: { album: AlbumDto }) {
    const skippedCount = countSkippedTracks(album.tracks);
    return (
        <MetaLine
            items={[
                <Badge key="type" variant="secondary">{releaseTypeLabels[album.type]}</Badge>,
                formatReleaseDate(album),
                skippedCount > 0 && skippedSongsLabel(skippedCount),
                album.rating !== null && <RatingBadge key="rating" rating={album.rating} />,
            ]}
        />
    );
}

/** "5 releases · 42 songs", the same counts as the Music card on the artist page. */
function releasesMeta(albums: AlbumDto[]): string {
    const songCount = albums.reduce((sum, album) => sum + album.trackCount, 0);
    return `${releaseCountLabel(albums.length)} · ${songCountLabel(songCount)}`;
}

/** One release in a box. The whole row opens the album page. */
// artistName is our artist's name: the URL needs it, and YouTube may spell the artist differently.
function ReleaseRow({ artistName, album }: { artistName: string; album: AlbumDto }) {
    return (
        <li>
            <Link
                to={albumPath(artistName, album.releaseYear, album.id)}
                className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
            >
                <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-12" />
                <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold leading-snug">{album.title}</span>
                    <ReleaseMeta album={album} />
                </span>
            </Link>
        </li>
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
        <ul aria-label={label} className="space-y-1">
            {albums.map((album) => <ReleaseRow key={album.id} artistName={artistName} album={album} />)}
        </ul>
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
                meta={releasesMeta(allAlbums)}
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
                        meta={releasesMeta(group.albums)}
                        label={`${year} releases (${group.albums.length})`}
                        // The search keeps the filters, so the year opens filtered the same way.
                        to={artistYearPath(artistName, "music", year) + location.search}
                    />
                );
            })}
        </div>
    );
}
