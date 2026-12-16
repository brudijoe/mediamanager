import { CirclePlay } from "lucide-react";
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

type TrackListProps = {
    album: Pick<AlbumDto, "id" | "title" | "tracks" | "youtubePlaylistId">;
};

/** Simple song list: number, title, duration, rating and a play link. */
export function TrackList({ album }: TrackListProps) {
    const rateMutation = useRateTrack();

    return (
        <div className="space-y-2">
            <ol aria-label={`Songs of ${album.title}`} className="divide-y">
                {album.tracks.map((track) => (
                    // No padding above the first and below the last song: the rows only need
                    // room around the dividers, and the list lines up with the cover next to it.
                    <li key={track.id} className="flex items-center gap-2 py-1.5 first:pt-0 last:pb-0 sm:gap-3">
                        <span className="w-5 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                            {track.position}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-sm">{track.title}</span>
                        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                            {formatTrackDuration(track.durationSeconds)}
                        </span>
                        <TrackRatingSelect
                            track={track}
                            disabled={rateMutation.isPending && rateMutation.variables?.trackId === track.id}
                            onChange={(rating) => rateMutation.mutate({ albumId: album.id, trackId: track.id, ...rating })}
                        />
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
                ))}
            </ol>
            {rateMutation.isError && (
                <FieldError>{rateMutation.error.message}</FieldError>
            )}
        </div>
    );
}
