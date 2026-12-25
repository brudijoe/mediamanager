import { Link } from "react-router";
import { CirclePlay, Music } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { RatingBadge } from "@/components/common/rating-badge";
import { roundedRowClassName } from "@/components/common/rounded-rows";
import { RowList } from "@/components/common/row-list";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { collectRatedSongs, youtubeMusicTrackUrl, type RatedSong } from "@/lib/album";
import { formatTrackDuration } from "@/lib/format-duration";
import { albumPath } from "@/lib/slug";
import { cn } from "cn";
import type { AlbumDto } from "@/types/types";

/** Like a `LinkRow`, but with two links (album and YouTube Music), so the row itself is none. */
// artistName is our artist's name: the URL needs it, and YouTube may spell the artist differently.
function SongRow({ artistName, song }: { artistName: string; song: RatedSong }) {
    const { track, album } = song;

    return (
        <li className={cn("flex items-center gap-2 p-2 transition-colors hover:bg-muted/50 sm:gap-3", roundedRowClassName)}>
            <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold leading-snug">{track.title}</span>
                {/* Like in LinkRow. */}
                <span className="mt-1 block">
                    <MetaLine
                        items={[
                            <RatingBadge key="rating" kind="music" rating={track.rating} />,
                            <Link
                                key="album"
                                to={albumPath(artistName, album.releaseYear, album.id)}
                                className="min-w-0 break-words hover:text-foreground hover:underline"
                            >
                                {album.title} · {album.releaseYear}
                            </Link>,
                        ]}
                    />
                </span>
            </span>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                {formatTrackDuration(track.durationSeconds)}
            </span>
            <a
                href={youtubeMusicTrackUrl(track.videoId, album.youtubePlaylistId)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Play ${track.title} on YouTube Music`}
                title="Play on YouTube Music"
                className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "shrink-0")}
            >
                <CirclePlay />
            </a>
        </li>
    );
}

type ArtistSongsProps = {
    artistName: string;
    /** The artist's listened albums. */
    albums: AlbumDto[];
    /** Minimum rating as chosen in the filters, e.g. "9". */
    minRating: string;
};

/** The artist's best songs across all listened albums. */
export function ArtistSongs({ artistName, albums, minRating }: ArtistSongsProps) {
    const songs = collectRatedSongs(albums, Number(minRating));

    if (songs.length === 0) {
        return <EmptyState icon={Music} color="music" title="No songs with this rating yet" />;
    }

    return (
        <Card className="p-2">
            <RowList label={`Best songs of ${artistName}`}>
                {songs.map((song) => <SongRow key={song.track.id} artistName={artistName} song={song} />)}
            </RowList>
        </Card>
    );
}
