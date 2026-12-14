import { cn } from "cn";

import { Field, FieldLabel, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { RatingBadge } from "@/components/common/rating-badge";

const ratingOptions = [
    { value: 7, label: "Good" },
    { value: 8, label: "Very good" },
    { value: 9, label: "Perfect" },
    { value: 10, label: "Legendary" },
] as const;

type VideoRatingCardsProps = {
    idPrefix: string;
    /** "7" … "10", or "" while nothing is picked. */
    value: string;
    onValueChange: (value: string) => void;
    required: boolean;
    invalid: boolean;
};

/** shadcn's choice cards: the whole card is the label of its radio, so a click anywhere picks it. */
export function VideoRatingCards({ idPrefix, value, onValueChange, required, invalid }: VideoRatingCardsProps) {
    return (
        <RadioGroup
            name={idPrefix}
            aria-label="Rating"
            value={value}
            required={required}
            onValueChange={onValueChange}
            // "10 Legendary ◯" needs about 152px: four cards fit next to each other only from md.
            className="grid gap-2 sm:grid-cols-2 md:grid-cols-4"
        >
            {ratingOptions.map((option) => (
                <FieldLabel
                    key={option.value}
                    htmlFor={`${idPrefix}-${option.value}`}
                    // The whole card turns red, like the border of a missing text field.
                    className={cn(invalid && "border-destructive")}
                >
                    {/* Badge, text and radio in one row keep the cards low. */}
                    <Field orientation="horizontal">
                        <FieldTitle className="min-w-0 flex-1">
                            {/* Same badge as in the video table, so users learn the colors here. */}
                            <RatingBadge rating={option.value} />
                            <span className="font-normal">{option.label}</span>
                        </FieldTitle>
                        <RadioGroupItem
                            id={`${idPrefix}-${option.value}`}
                            value={String(option.value)}
                            aria-label={`${option.value} ${option.label}`}
                            aria-invalid={invalid || undefined}
                        />
                    </Field>
                </FieldLabel>
            ))}
        </RadioGroup>
    );
}
