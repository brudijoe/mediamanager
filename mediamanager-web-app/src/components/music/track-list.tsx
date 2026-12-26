import { CirclePlay, Clock, Star, Video } from "lucide-react";
import { roundedTableBodyClassName } from "@/components/common/rounded-rows";
import { TrackPerformers } from "@/components/music/track-performers";
import { TrackRatingSelect } from "@/components/music/track-rating-select";
import { buttonVariants } from "@/components/ui/button";
import { useRateTrack } from "@/hooks/useAlbums";
import { youtubeMusicTrackUrl } from "@/lib/album";
import { formatTrackDuration } from "@/lib/format-duration";
import { cn } from "cn";
import type { AlbumDto } from "@/types/types";
import { FieldError } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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
    album: Pick<AlbumDto, "id" | "title" | "tracks" | "youtubePlaylistId" | "matchedArtistId" | "artistName">;
};

// Tighter than shadcn's cells, so the title keeps enough room on a phone.
const cellClassName = "px-1.5 py-1";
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
                <TableBody className={roundedTableBodyClassName}>
                    {album.tracks.map((track) => (
                        <TableRow key={track.id}>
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
