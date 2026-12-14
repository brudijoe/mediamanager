import { X } from "lucide-react";
import type { ArtistDto } from "@/api/artists";
import {
    Combobox,
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
    ComboboxSeparator,
} from "@/components/ui/combobox";
import { InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";

// { value, label } is the shape Base UI reads on its own: the label is shown and filtered.
type ArtistOption = { value: number; label: string };
type ArtistGroup = { value: string; items: ArtistOption[] };

/** Active artists first; disbanded artists get their own group, because older videos still belong to them. */
function groupArtists(artists: Array<Pick<ArtistDto, "id" | "name" | "status">>): ArtistGroup[] {
    const toOption = (artist: Pick<ArtistDto, "id" | "name">) => ({ value: artist.id, label: artist.name });
    const groups: ArtistGroup[] = [
        { value: "Artists", items: artists.filter((artist) => artist.status !== "disbanded").map(toOption) },
        { value: "Disbanded", items: artists.filter((artist) => artist.status === "disbanded").map(toOption) },
    ];
    return groups.filter((group) => group.items.length > 0);
}

type ArtistComboboxProps = {
    /** Connects the input with its FieldLabel. */
    id: string;
    artists: Array<Pick<ArtistDto, "id" | "name" | "status">>;
    value: number | null;
    onValueChange: (artistId: number | null) => void;
    placeholder?: string;
    disabled?: boolean;
    required?: boolean;
    invalid?: boolean;
    /** Shows an "x" to remove the chosen artist again. */
    clearable?: boolean;
};

/**
 * Artist selection with a search field: typing filters the list,
 * so it stays quick to use however many artists there are.
 */
export function ArtistCombobox({
    id,
    artists,
    value,
    onValueChange,
    placeholder = "Select an artist",
    disabled = false,
    required = false,
    invalid = false,
    clearable = false,
}: ArtistComboboxProps) {
    const groups = groupArtists(artists);
    const options = groups.flatMap((group) => group.items);
    const selectedOption = options.find((option) => option.value === value) ?? null;
    const showRemove = clearable && selectedOption !== null && !disabled;

    return (
        <Combobox
            items={groups}
            value={selectedOption}
            onValueChange={(option) => onValueChange(option?.value ?? null)}
            // Options are rebuilt on every render, so compare by id instead of by object.
            isItemEqualToValue={(item, selected) => item.value === selected.value}
            disabled={disabled}
            autoHighlight
        >
            <ComboboxInput
                id={id}
                placeholder={placeholder}
                className="w-full"
                disabled={disabled}
                aria-required={required}
                aria-invalid={invalid || undefined}
                // The remove button takes the arrow's place, like shadcn's own clear button.
                showTrigger={!showRemove}
            >
                {/* Our own button instead of shadcn's clear: that one has no name and no keyboard focus. */}
                {showRemove && (
                    <InputGroupAddon align="inline-end">
                        <InputGroupButton
                            size="icon-xs"
                            variant="ghost"
                            aria-label="Remove artist"
                            title="Remove artist"
                            onClick={() => onValueChange(null)}
                        >
                            <X />
                        </InputGroupButton>
                    </InputGroupAddon>
                )}
            </ComboboxInput>
            <ComboboxContent>
                <ComboboxEmpty>No artist found</ComboboxEmpty>
                <ComboboxList>
                    {(group: ArtistGroup, index: number) => (
                        <ComboboxGroup key={group.value} items={group.items}>
                            {index > 0 && <ComboboxSeparator />}
                            <ComboboxLabel>{group.value}</ComboboxLabel>
                            <ComboboxCollection>
                                {(option: ArtistOption) => (
                                    <ComboboxItem key={option.value} value={option}>
                                        {option.label}
                                    </ComboboxItem>
                                )}
                            </ComboboxCollection>
                        </ComboboxGroup>
                    )}
                </ComboboxList>
            </ComboboxContent>
        </Combobox>
    );
}
