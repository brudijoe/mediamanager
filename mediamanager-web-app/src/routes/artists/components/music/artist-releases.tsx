import { useState } from "react";
import { Link } from "react-router";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { AlbumCover } from "@/components/music/album-cover";
import { MetaLine } from "@/components/common/meta-line";
import { LabeledRating } from "@/components/common/rating-badge";
import { Badge } from "@/components/ui/badge";
import {
    countSkippedTracks,
    formatReleaseDate,
    groupAlbumsByYear,
    releaseCountLabel,
    releaseTypeLabels,
    skippedSongsLabel,
} from "@/lib/album";
import { albumPath } from "@/lib/slug";
import type { AlbumDto } from "@/types/types";

/** "11.10.2024 · Rating: [6.6] · 1 song skipped"; rating and skipped only when there are any. */
function ReleaseMeta({ album }: { album: AlbumDto }) {
    const skippedCount = countSkippedTracks(album.tracks);
    return (
        <MetaLine
            items={[
                formatReleaseDate(album),
                album.rating !== null && <LabeledRating rating={album.rating} />,
                skippedCount > 0 && skippedSongsLabel(skippedCount),
            ]}
        />
    );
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
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                        <Badge variant="secondary">{releaseTypeLabels[album.type]}</Badge>
                        <ReleaseMeta album={album} />
                    </span>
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

/** The artist's releases: first all of them, then grouped by year, like the videos tab. */
export function ArtistReleases({ artistName, albums }: ArtistReleasesProps) {
    // "all" or a year, e.g. "2024".
    const [expandedBoxes, setExpandedBoxes] = useState<Set<string>>(() => new Set());

    const groups = groupAlbumsByYear(albums);
    // The groups are already newest first, so flattening them keeps that order.
    const allAlbums = groups.flatMap((group) => group.albums);

    function setBoxOpen(boxId: string, open: boolean) {
        const next = new Set(expandedBoxes);
        if (open) {
            next.add(boxId);
        } else {
            next.delete(boxId);
        }
        setExpandedBoxes(next);
    }

    return (
        <div className="space-y-3">
            <CollapsibleBox
                title="All releases"
                meta={releaseCountLabel(allAlbums.length)}
                label={`All releases (${allAlbums.length})`}
                open={expandedBoxes.has("all")}
                onOpenChange={(open) => setBoxOpen("all", open)}
            >
                <ul aria-label={`All ${artistName} releases`} className="space-y-1">
                    {allAlbums.map((album) => <ReleaseRow key={album.id} artistName={artistName} album={album} />)}
                </ul>
            </CollapsibleBox>

            {groups.map((group) => {
                const yearId = String(group.year);
                return (
                    <CollapsibleBox
                        key={yearId}
                        title={yearId}
                        meta={releaseCountLabel(group.albums.length)}
                        label={`${group.year} releases (${group.albums.length})`}
                        open={expandedBoxes.has(yearId)}
                        onOpenChange={(open) => setBoxOpen(yearId, open)}
                    >
                        <ul aria-label={`${artistName} releases from ${group.year}`} className="space-y-1">
                            {group.albums.map((album) => <ReleaseRow key={album.id} artistName={artistName} album={album} />)}
                        </ul>
                    </CollapsibleBox>
                );
            })}
        </div>
    );
}
