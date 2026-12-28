import { useRef, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

type ToolbarSearchProps = {
    /** Placeholder and accessible name, e.g. "Search artists". */
    label: string;
    /** A shorter placeholder beside a heading that already names the items, e.g. "Search". */
    placeholder?: string;
    /** The `ToolbarHeading` of what is searched, left of the field; both together keep the width. */
    heading?: ReactNode;
    value: string;
    onChange: (value: string) => void;
};

/**
 * The search of a `Toolbar`, with or without a heading. It fills the row next to the buttons; from `lg:`
 * it is as wide as one artist card (a third of the page), so it does not stretch across a 1920px screen.
 */
export function ToolbarSearch({ label, placeholder = label, heading, value, onChange }: ToolbarSearchProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    function clear() {
        onChange("");
        // Back in the field, so the next search can be typed right away.
        inputRef.current?.focus();
    }

    return (
        // The calc subtracts the grid's gap-3 (0.75rem) between the cards. min-w-min: on the smallest phones
        // the buttons wrap below, before the search (min-w-24) is too narrow to type in.
        <div className="flex min-w-min flex-1 items-center gap-3 lg:flex-none lg:basis-[calc((100%-1.5rem)/3)]">
            {heading}
            <div className="min-w-24 flex-1">
                <InputGroup>
                    <InputGroupInput
                        ref={inputRef}
                        type="search"
                        aria-label={label}
                        placeholder={placeholder}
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
        </div>
    );
}
