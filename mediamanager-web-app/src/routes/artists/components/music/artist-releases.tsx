import { useState } from "react";
import { Link } from "react-router";
import { Music } from "lucide-react";
import { CollapsibleBox } from "@/components/common/collapsible-box";
import { EmptyState } from "@/components/common/empty-state";
import { AlbumCover } from "@/components/music/album-cover";
import { Badge } from "@/components/ui/badge";
import { formatReleaseDate, groupAlbumsByYear, releaseCountLabel, releaseTypeLabels } from "@/lib/album";
import { albumPath } from "@/lib/slug";
import type { AlbumDto } from "@/types/types";

/** One release in a year box. The whole row opens the album page. */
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
                        <span>{formatReleaseDate(album)}</span>
                        {album.rating !== null && <span>Rating: {album.rating}/10</span>}
                    </span>
                </span>
            </Link>
        </li>
    );
}

type ArtistReleasesProps = {
    artistName: string;
    /** The artist's listened albums. */
    albums: AlbumDto[];
};

/** The artist's releases, grouped by year like the videos tab. */
export function ArtistReleases({ artistName, albums }: ArtistReleasesProps) {
    const [expandedYears, setExpandedYears] = useState<Set<number>>(() => new Set());

    if (albums.length === 0) {
        return <EmptyState icon={Music} title={`No listened releases of ${artistName} yet`} />;
    }

    function toggleYear(year: number, open: boolean) {
        const next = new Set(expandedYears);
        if (open) {
            next.add(year);
        } else {
            next.delete(year);
        }
        setExpandedYears(next);
    }

    return (
        <div className="space-y-3">
            {groupAlbumsByYear(albums).map((group) => (
                <CollapsibleBox
                    key={group.year}
                    title={String(group.year)}
                    meta={releaseCountLabel(group.albums.length)}
                    label={`${group.year} releases (${group.albums.length})`}
                    open={expandedYears.has(group.year)}
                    onOpenChange={(open) => toggleYear(group.year, open)}
                >
                    <ul aria-label={`${artistName} releases from ${group.year}`} className="space-y-1">
                        {group.albums.map((album) => <ReleaseRow key={album.id} artistName={artistName} album={album} />)}
                    </ul>
                </CollapsibleBox>
            ))}
        </div>
    );
}
