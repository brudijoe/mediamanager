import { CirclePlay, Clock, Star, Video } from "lucide-react";
import { TrackPerformers } from "@/components/music/track-performers";
import { buttonVariants } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useRateTrack } from "@/hooks/useAlbums";
import { youtubeMusicTrackUrl } from "@/lib/album";
import { formatTrackDuration } from "@/lib/format-duration";
import { cn } from "cn";
import type { AlbumDto, AlbumTrackDto } from "@/types/types";
import { FieldError } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// "–" = not rated yet, "Skip" = heard but deliberately not rated.
// Neither counts for the album rating.
const SKIP_VALUE = "skip";
const notRatedItems = [
    { label: "–", value: null },
    { label: "Skip", value: SKIP_VALUE },
];
const scoreItems = Array.from({ length: 10 }, (_, index) => ({ label: String(10 - index), value: String(10 - index) }));
const ratingItems = [...notRatedItems, ...scoreItems];

type TrackRating = { rating: number | null; skipped: boolean };

function selectValueOf(track: AlbumTrackDto): string | null {
    if (track.skipped) {
        return SKIP_VALUE;
    }
    if (track.rating === null) {
        return null;
    }
    return String(track.rating);
}

function trackRatingOf(value: string | null): TrackRating {
    if (value === SKIP_VALUE) {
        return { rating: null, skipped: true };
    }
    if (value === null) {
        return { rating: null, skipped: false };
    }
    return { rating: Number(value), skipped: false };
}

function TrackRatingSelect({
    track,
    disabled,
    onChange,
}: {
    track: AlbumTrackDto;
    disabled: boolean;
    onChange: (rating: TrackRating) => void;
}) {
    return (
        <Select
            items={ratingItems}
            value={selectValueOf(track)}
            disabled={disabled}
            onValueChange={(value) => onChange(trackRatingOf(value))}
        >
            <SelectTrigger size="sm" className="w-20 shrink-0" aria-label={`Rating for ${track.title}`}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                    <SelectLabel>Rating</SelectLabel>
                    {notRatedItems.map((item) => (
                        <SelectItem key={item.value ?? "none"} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                    {scoreItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectGroup>
            </SelectContent>
        </Select>
    );
}

/** Small video icon after the title: the song has an official music video, usually a title song. */
function MusicVideoMark() {
    return (
        <span title="Music video" className="ml-1.5 inline-flex align-text-bottom text-muted-foreground">
            <Video aria-hidden="true" className="size-4" />
            <span className="sr-only">(music video)</span>
        </span>
    );
}

type TrackListProps = {
    album: Pick<AlbumDto, "id" | "title" | "tracks" | "youtubePlaylistId" | "artistId" | "artistName">;
};

// Rounded ends for the row highlight: a table row itself cannot have rounded corners.
const cellClassName = "px-1.5 py-1 first:rounded-l-md last:rounded-r-md";
// Columns that are only as wide as their content, so the title gets the rest.
const narrowCellClassName = "w-px";

/**
 * The songs as a table like on Spotify: #, title, artist, duration, rating and a play link.
 * On phones the artist moves below the title, so the row keeps its room for the rating.
 */
export function TrackList({ album }: TrackListProps) {
    const rateMutation = useRateTrack();

    return (
        <div className="space-y-2">
            <Table aria-label={`Songs of ${album.title}`}>
                <TableHeader>
                    <TableRow className="hover:bg-transparent">
                        <TableHead className={cn(cellClassName, narrowCellClassName, "text-center text-muted-foreground")}>#</TableHead>
                        <TableHead className={cn(cellClassName, "text-muted-foreground")}>Title</TableHead>
                        <TableHead className={cn(cellClassName, "hidden text-muted-foreground sm:table-cell")}>Artist</TableHead>
                        <TableHead className={cn(cellClassName, narrowCellClassName, "text-center text-muted-foreground")}>
                            <Clock aria-hidden="true" className="mx-auto size-4" />
                            <span className="sr-only">Duration</span>
                        </TableHead>
                        <TableHead className={cn(cellClassName, narrowCellClassName, "text-center text-muted-foreground")}>
                            {/* A star like on IMDb, where it also stands for a 1–10 rating. */}
                            <Star aria-hidden="true" className="mx-auto size-4" />
                            <span className="sr-only">Rating</span>
                        </TableHead>
                        <TableHead className={cn(cellClassName, narrowCellClassName)}>
                            <span className="sr-only">Play</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {album.tracks.map((track) => (
                        // No dividers between the songs: the hover marks the row the rating belongs to.
                        <TableRow key={track.id} className="border-0">
                            <TableCell className={cn(cellClassName, "text-center tabular-nums text-muted-foreground")}>
                                {track.position}
                            </TableCell>
                            <TableCell className={cn(cellClassName, "whitespace-normal")}>
                                <span className="block break-words">
                                    {track.title}
                                    {track.hasMusicVideo && <MusicVideoMark />}
                                </span>
                                <span className="block text-muted-foreground sm:hidden">
                                    <TrackPerformers title={track.title} album={album} />
                                </span>
                            </TableCell>
                            <TableCell className={cn(cellClassName, "hidden whitespace-normal text-muted-foreground sm:table-cell")}>
                                <TrackPerformers title={track.title} album={album} />
                            </TableCell>
                            <TableCell className={cn(cellClassName, "text-center tabular-nums text-muted-foreground")}>
                                {formatTrackDuration(track.durationSeconds)}
                            </TableCell>
                            <TableCell className={cn(cellClassName, "text-center")}>
                                <TrackRatingSelect
                                    track={track}
                                    disabled={rateMutation.isPending && rateMutation.variables?.trackId === track.id}
                                    onChange={(rating) => rateMutation.mutate({ albumId: album.id, trackId: track.id, ...rating })}
                                />
                            </TableCell>
                            <TableCell className={cellClassName}>
                                <a
                                    href={youtubeMusicTrackUrl(track.videoId, album.youtubePlaylistId)}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={`Play ${track.title} on YouTube Music`}
                                    title="Play on YouTube Music"
                                    className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                                >
                                    <CirclePlay />
                                </a>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            {rateMutation.isError && (
                <FieldError>{rateMutation.error.message}</FieldError>
            )}
        </div>
    );
}
