import { useRef } from "react";
import { Search, X } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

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
    const inputRef = useRef<HTMLInputElement>(null);

    function clear() {
        onChange("");
        // Back in the field, so the next search can be typed right away.
        inputRef.current?.focus();
    }

    return (
        // The calc subtracts the grid's gap-3 (0.75rem) between the cards.
        <div className="min-w-0 flex-1 sm:flex-none sm:basis-[calc((100%-0.75rem)/2)] lg:basis-[calc((100%-1.5rem)/3)]">
            <InputGroup>
                <InputGroupInput
                    ref={inputRef}
                    type="search"
                    aria-label={label}
                    placeholder={label}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    // Chrome's own clear button is blue and ignores the theme; ours below replaces it.
                    className="[&::-webkit-search-cancel-button]:appearance-none"
                />
                <InputGroupAddon>
                    <Search aria-hidden="true" />
                </InputGroupAddon>
                {/* Like the remove button of the artist combobox: theme colors, a name, keyboard focus. */}
                {value !== "" && (
                    <InputGroupAddon align="inline-end">
                        <InputGroupButton
                            size="icon-xs"
                            variant="ghost"
                            aria-label="Clear search"
                            title="Clear search"
                            onClick={clear}
                        >
                            <X />
                        </InputGroupButton>
                    </InputGroupAddon>
                )}
            </InputGroup>
        </div>
    );
}
