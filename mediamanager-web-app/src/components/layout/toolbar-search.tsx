import { Search } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

type ToolbarSearchProps = {
    /** Placeholder and accessible name, e.g. "Search artists". */
    label: string;
    value: string;
    onChange: (value: string) => void;
};

/**
 * The search on the left of a `Toolbar`. On a phone it fills the row next to "Filters";
 * from `sm:` it is as wide as one artist card (half the page, from `lg:` a third), so a short
 * search does not stretch across a 1920px screen and still shows its whole placeholder.
 */
export function ToolbarSearch({ label, value, onChange }: ToolbarSearchProps) {
    return (
        // The calc subtracts the grid's gap-3 (0.75rem) between the cards.
        <div className="min-w-0 flex-1 sm:flex-none sm:basis-[calc((100%-0.75rem)/2)] lg:basis-[calc((100%-1.5rem)/3)]">
            <InputGroup>
                <InputGroupInput
                    type="search"
                    aria-label={label}
                    placeholder={label}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                />
                <InputGroupAddon>
                    <Search aria-hidden="true" />
                </InputGroupAddon>
            </InputGroup>
        </div>
    );
}
