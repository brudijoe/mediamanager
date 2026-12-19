// Base UI's radio directly: shadcn's RadioGroupItem is a fixed 16px circle,
// but here the whole chip (a Badge) is the radio.
import { Radio } from "@base-ui/react/radio";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { RadioGroup } from "@/components/ui/radio-group";

const ratingOptions = [
    { value: 7, label: "Good" },
    { value: 8, label: "Very good" },
    { value: 9, label: "Perfect" },
    { value: 10, label: "Legendary" },
] as const;

// Per level: the number in its rating color (like RatingBadge), and the whole
// chip filled with that color once chosen. Full class names, so Tailwind finds them.
const ratingChipClassNames: Record<number, { chip: string; number: string }> = {
    7: { chip: "data-checked:border-rating-7 data-checked:bg-rating-7", number: "text-rating-7" },
    8: { chip: "data-checked:border-rating-8 data-checked:bg-rating-8", number: "text-rating-8" },
    9: { chip: "data-checked:border-rating-9 data-checked:bg-rating-9", number: "text-rating-9" },
    10: { chip: "data-checked:border-rating-10 data-checked:bg-rating-10", number: "text-rating-10" },
};

type VideoRatingChoiceProps = {
    idPrefix: string;
    /** "7" … "10", or "" while nothing is picked. */
    value: string;
    onValueChange: (value: string) => void;
    required: boolean;
    invalid: boolean;
};

/**
 * The four ratings as chips like the members and keywords (ChoiceChips), in
 * one wrapping row of the app's dialog and the extension's overlay. A chosen
 * rating is filled with its color. Still a radio group, so exactly one is
 * chosen and the arrow keys move between them.
 */
export function VideoRatingChoice({ idPrefix, value, onValueChange, required, invalid }: VideoRatingChoiceProps) {
    return (
        <RadioGroup
            name={idPrefix}
            aria-label="Rating"
            value={value}
            required={required}
            onValueChange={(next) => onValueChange(String(next))}
            className="flex flex-wrap gap-1"
        >
            {ratingOptions.map((option) => {
                const classNames = ratingChipClassNames[option.value];
                return (
                    <Radio.Root
                        key={option.value}
                        value={String(option.value)}
                        aria-label={`${option.value} ${option.label}`}
                        aria-invalid={invalid || undefined}
                        render={<Badge variant="outline" />}
                        className={cn(
                            "group/rating cursor-pointer not-data-checked:hover:bg-muted data-checked:text-background",
                            classNames.chip,
                        )}
                    >
                        <span className={cn("tabular-nums group-data-checked/rating:text-background", classNames.number)}>
                            {option.value}
                        </span>
                        {option.label}
                    </Radio.Root>
                );
            })}
        </RadioGroup>
    );
}
