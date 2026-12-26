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
import type { AlbumTrackDto } from "@/types/types";

// "–" = not rated yet, "Skip" = heard but deliberately not rated.
// Neither counts for the album rating.
const SKIP_VALUE = "skip";
const skipItem = { label: "Skip", value: SKIP_VALUE };
const scoreItems = Array.from({ length: 10 }, (_, index) => ({ label: String(10 - index), value: String(10 - index) }));

export type TrackRating = { rating: number | null; skipped: boolean };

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

type TrackRatingSelectProps = {
    track: AlbumTrackDto;
    disabled: boolean;
    onChange: (rating: TrackRating) => void;
};

/** Rates or skips a song. An unrated song from the PC says "Imported" instead of "–" (ADR 0042). */
export function TrackRatingSelect({ track, disabled, onChange }: TrackRatingSelectProps) {
    const notRatedItems = [{ label: track.fromPc ? "Imported" : "–", value: null }, skipItem];

    return (
        <Select
            items={[...notRatedItems, ...scoreItems]}
            value={selectValueOf(track)}
            disabled={disabled}
            onValueChange={(value) => onChange(trackRatingOf(value))}
        >
            {/* w-26: as wide as "Imported" needs, for every song, so the column stays straight. */}
            <SelectTrigger size="sm" className="w-26 shrink-0" aria-label={`Rating for ${track.title}`}>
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
