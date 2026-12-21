// Base UI's radio directly: shadcn's RadioGroupItem is a fixed 16px circle,
// but here the whole chip (a Badge) is the radio.
import { Radio } from "@base-ui/react/radio";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { RadioGroup } from "@/components/ui/radio-group";

/** A rating from 1 to 10, or skipped: seen, but deliberately not rated (ADR 0019). Never both. */
export type RatingChoiceValue = {
    rating: number | null;
    skipped: boolean;
};

const NO_RATING: RatingChoiceValue = { rating: null, skipped: false };

const SKIP_VALUE = "skip";
const ratingNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Per level: the number in its rating color (like RatingBadge), and the whole
// chip filled with that color once chosen. Full class names, so Tailwind finds them.
const ratingChipClassNames: Record<number, string> = {
    1: "text-rating-1 data-checked:border-rating-1 data-checked:bg-rating-1",
    2: "text-rating-2 data-checked:border-rating-2 data-checked:bg-rating-2",
    3: "text-rating-3 data-checked:border-rating-3 data-checked:bg-rating-3",
    4: "text-rating-4 data-checked:border-rating-4 data-checked:bg-rating-4",
    5: "text-rating-5 data-checked:border-rating-5 data-checked:bg-rating-5",
    6: "text-rating-6 data-checked:border-rating-6 data-checked:bg-rating-6",
    7: "text-rating-7 data-checked:border-rating-7 data-checked:bg-rating-7",
    8: "text-rating-8 data-checked:border-rating-8 data-checked:bg-rating-8",
    9: "text-rating-9 data-checked:border-rating-9 data-checked:bg-rating-9",
    10: "text-rating-10 data-checked:border-rating-10 data-checked:bg-rating-10",
};

// Skip is no judgement, so it stays gray: muted text, and a gray fill once chosen.
const skipChipClassName = "text-muted-foreground data-checked:border-muted-foreground data-checked:bg-muted-foreground";

function radioValueOf(value: RatingChoiceValue): string {
    if (value.skipped) {
        return SKIP_VALUE;
    }
    if (value.rating === null) {
        return "";
    }
    return String(value.rating);
}

function choiceValueOf(radioValue: string): RatingChoiceValue {
    if (radioValue === SKIP_VALUE) {
        return { rating: null, skipped: true };
    }
    return { rating: Number(radioValue), skipped: false };
}

type RatingChoiceProps = {
    idPrefix: string;
    value: RatingChoiceValue;
    onValueChange: (value: RatingChoiceValue) => void;
    /** False for highlights: whoever marks a scene liked it, so there is nothing to skip (ADR 0026). */
    withSkip?: boolean;
};

/**
 * "Skip" (unless `withSkip` is false) and the ratings 1 to 10 as chips like the members and keywords
 * (ChoiceChips), in one wrapping row. Used by the app's video dialog and the
 * extension's overlay. Unchosen chips are outlined with the number in its
 * rating color; the chosen one is filled. A second click on it takes the
 * choice away, because the rating is optional. Still a radio group, so at
 * most one is chosen and the arrow keys move between them.
 */
export function RatingChoice({ idPrefix, value, onValueChange, withSkip = true }: RatingChoiceProps) {
    const chosen = radioValueOf(value);
    const options = ratingNumbers.map((number) => ({
        value: String(number),
        label: String(number),
        // One width for all numbers, so "10" is not wider than "9".
        className: cn("w-8 tabular-nums", ratingChipClassNames[number]),
    }));
    if (withSkip) {
        options.unshift({ value: SKIP_VALUE, label: "Skip", className: skipChipClassName });
    }

    return (
        <RadioGroup
            name={idPrefix}
            aria-label="Rating"
            value={chosen}
            onValueChange={(next) => onValueChange(choiceValueOf(String(next)))}
            className="flex flex-wrap gap-1"
        >
            {options.map((option) => (
                <Radio.Root
                    key={option.value}
                    value={option.value}
                    // A radio alone cannot be cleared; choosing another goes through onValueChange.
                    onClick={() => {
                        if (chosen === option.value) {
                            onValueChange(NO_RATING);
                        }
                    }}
                    render={<Badge variant="outline" />}
                    className={cn(
                        "cursor-pointer not-data-checked:hover:bg-muted data-checked:text-background",
                        option.className,
                    )}
                >
                    {option.label}
                </Radio.Root>
            ))}
        </RadioGroup>
    );
}
