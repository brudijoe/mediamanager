import { CirclePlay } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useRateTrack } from "@/hooks/useAlbums";
import { youtubeMusicTrackUrl } from "@/lib/album";
import { formatTrackDuration } from "@/lib/format-duration";
import { cn } from "cn";
import type { AlbumDto, AlbumTrackDto } from "@/types/types";
import { FieldError } from "@/components/ui/field";

// null = not rated yet; such tracks do not count for the album rating.
const ratingItems = [
    { label: "–", value: null },
    ...Array.from({ length: 10 }, (_, index) => ({ label: String(10 - index), value: String(10 - index) })),
];

function TrackRatingSelect({
    track,
    disabled,
    onChange,
}: {
    track: AlbumTrackDto;
    disabled: boolean;
    onChange: (rating: number | null) => void;
}) {
    return (
        <Select
            items={ratingItems}
            value={track.rating === null ? null : String(track.rating)}
            disabled={disabled}
            onValueChange={(value) => onChange(value === null ? null : Number(value))}
        >
            <SelectTrigger size="sm" className="w-16 shrink-0" aria-label={`Rating for ${track.title}`}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                    <SelectLabel>Rating</SelectLabel>
                    {ratingItems.map((item) => (
                        <SelectItem key={item.value ?? "none"} value={item.value}>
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
                    <li key={track.id} className="flex items-center gap-2 py-1.5 sm:gap-3">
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
                            onChange={(rating) => rateMutation.mutate({ albumId: album.id, trackId: track.id, rating })}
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
