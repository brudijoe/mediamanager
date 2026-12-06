import { Link } from "react-router";
import { CirclePlay, Music } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { collectRatedSongs, youtubeMusicTrackUrl, type RatedSong } from "@/lib/album";
import { formatTrackDuration } from "@/lib/format-duration";
import { albumPath } from "@/lib/slug";
import { cn } from "@/lib/utils";
import type { AlbumDto } from "@/types/types";

// The value is the minimum rating. "All" still leaves out unrated songs.
const songFilterItems = [
    { label: "10", value: "10" },
    { label: "9+", value: "9" },
    { label: "8+", value: "8" },
    { label: "All", value: "1" },
];

type SongFilterSelectProps = {
    minRating: string;
    onChange: (minRating: string) => void;
};

export function SongFilterSelect({ minRating, onChange }: SongFilterSelectProps) {
    return (
        <Select
            items={songFilterItems}
            value={minRating}
            onValueChange={(value) => {
                if (value !== null) onChange(value);
            }}
        >
            <SelectTrigger size="sm" className="w-24" aria-label="Minimum rating">
                <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
                {songFilterItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

// artistName is our artist's name: the URL needs it, and YouTube may spell the artist differently.
function SongRow({ artistName, song }: { artistName: string; song: RatedSong }) {
    const { track, album } = song;

    return (
        <li className="flex items-center gap-2 py-2 sm:gap-3">
            <Badge variant="secondary" className="w-8 shrink-0 tabular-nums" aria-label={`Rating ${track.rating}`}>
                {track.rating}
            </Badge>
            <span className="min-w-0 flex-1">
                <span className="block break-words text-sm">{track.title}</span>
                <Link
                    to={albumPath(artistName, album.releaseYear, album.id)}
                    className="break-words text-sm text-muted-foreground hover:text-foreground hover:underline"
                >
                    {album.title} · {album.releaseYear}
                </Link>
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
    minRating: string;
};

/** The artist's best songs across all listened albums. */
export function ArtistSongs({ artistName, albums, minRating }: ArtistSongsProps) {
    const songs = collectRatedSongs(albums, Number(minRating));

    if (songs.length === 0) {
        return <EmptyState icon={Music} title="No songs with this rating yet" />;
    }

    return (
        <Card className="p-3">
            <ol aria-label={`Best songs of ${artistName}`} className="divide-y">
                {songs.map((song) => <SongRow key={song.track.id} artistName={artistName} song={song} />)}
            </ol>
        </Card>
    );
}
