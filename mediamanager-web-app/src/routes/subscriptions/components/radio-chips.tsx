// Base UI's radio directly, like RatingChoice: the whole chip (a Badge) is the radio.
import { Radio } from "@base-ui/react/radio";
import { Badge } from "@/components/ui/badge";
import { RadioGroup } from "@/components/ui/radio-group";

type RadioChipsProps<T extends string> = {
    /** Names the group for screen readers, e.g. "SIGNAL". */
    label: string;
    options: Array<{ value: T; label: string }>;
    value: T;
    onValueChange: (value: T) => void;
};

/** Exactly one of a few choices, as chips that look like `ChoiceChips`: the chosen one is filled. */
export function RadioChips<T extends string>({ label, options, value, onValueChange }: RadioChipsProps<T>) {
    return (
        <RadioGroup
            aria-label={label}
            value={value}
            onValueChange={(next) => onValueChange(next as T)}
            className="flex w-auto flex-wrap gap-1"
        >
            {options.map((option) => (
                <Radio.Root
                    key={option.value}
                    value={option.value}
                    render={<Badge variant="outline" />}
                    className="cursor-pointer not-data-checked:hover:bg-muted data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground"
                >
                    {option.label}
                </Radio.Root>
            ))}
        </RadioGroup>
    );
}
