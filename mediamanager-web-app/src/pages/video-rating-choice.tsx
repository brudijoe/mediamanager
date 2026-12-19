import { Field, FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { RatingBadge } from "@/components/common/rating-badge";

const ratingOptions = [
    { value: 7, label: "Good" },
    { value: 8, label: "Very good" },
    { value: 9, label: "Perfect" },
    { value: 10, label: "Legendary" },
] as const;

type VideoRatingChoiceProps = {
    idPrefix: string;
    /** "7" … "10", or "" while nothing is picked. */
    value: string;
    onValueChange: (value: string) => void;
    required: boolean;
    invalid: boolean;
};

/**
 * The four ratings as plain radios in one wrapping row, like the checkboxes
 * of members and keywords, so the choice takes one line in the app's dialog
 * and in the extension's overlay.
 */
export function VideoRatingChoice({ idPrefix, value, onValueChange, required, invalid }: VideoRatingChoiceProps) {
    return (
        <RadioGroup
            name={idPrefix}
            aria-label="Rating"
            value={value}
            required={required}
            onValueChange={onValueChange}
            className="flex flex-wrap gap-x-4 gap-y-2"
        >
            {ratingOptions.map((option) => (
                <Field key={option.value} orientation="horizontal" className="w-auto items-center gap-2">
                    <RadioGroupItem
                        id={`${idPrefix}-${option.value}`}
                        value={String(option.value)}
                        aria-label={`${option.value} ${option.label}`}
                        aria-invalid={invalid || undefined}
                    />
                    <FieldLabel htmlFor={`${idPrefix}-${option.value}`} className="font-normal">
                        {/* Same badge as in the video table, so users learn the colors here. */}
                        <RatingBadge rating={option.value} />
                        {option.label}
                    </FieldLabel>
                </Field>
            ))}
        </RadioGroup>
    );
}
