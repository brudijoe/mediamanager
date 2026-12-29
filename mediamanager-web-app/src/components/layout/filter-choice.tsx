import {
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";

/** The menu's value for "no filter"; an option's value is never empty. */
const ALL = "";

type FilterChoiceProps = {
    /** What is chosen, e.g. "Channel". */
    label: string;
    /** The first choice, which filters nothing, e.g. "All channels". */
    allLabel: string;
    options: ReadonlyArray<{ value: string; label: string }>;
    /** Null shows everything. */
    value: string | null;
    onChange: (value: string | null) => void;
};

/** One choice in a "Filters" menu: everything, or only one of the options. */
export function FilterChoice({ label, allLabel, options, value, onChange }: FilterChoiceProps) {
    return (
        <DropdownMenuGroup>
            <DropdownMenuLabel>{label}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
                value={value ?? ALL}
                onValueChange={(next: string) => onChange(next === ALL ? null : next)}
            >
                <DropdownMenuRadioItem value={ALL}>{allLabel}</DropdownMenuRadioItem>
                {options.map((option) => (
                    <DropdownMenuRadioItem key={option.value} value={option.value}>{option.label}</DropdownMenuRadioItem>
                ))}
            </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
    );
}
