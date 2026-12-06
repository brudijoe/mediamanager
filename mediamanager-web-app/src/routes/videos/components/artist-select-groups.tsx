import {
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
} from "@/components/ui/select";

export type ArtistSelectItem = {
    label: string;
    /** null is the placeholder entry, e.g. "Select an artist". */
    value: string | null;
    disbanded: boolean;
};

/**
 * Select options with active artists first and disbanded artists in their own group.
 * Disbanded artists stay selectable, because older videos still belong to them.
 */
export function ArtistSelectGroups({ items }: { items: ArtistSelectItem[] }) {
    const activeItems = items.filter((item) => !item.disbanded);
    const disbandedItems = items.filter((item) => item.disbanded);

    return (
        <>
            <SelectGroup>
                <SelectLabel>Artists</SelectLabel>
                {activeItems.map((item) => (
                    <SelectItem key={item.value ?? "empty"} value={item.value}>
                        {item.label}
                    </SelectItem>
                ))}
            </SelectGroup>
            {disbandedItems.length > 0 && (
                <>
                    <SelectSeparator />
                    <SelectGroup>
                        <SelectLabel>Disbanded</SelectLabel>
                        {disbandedItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                                {item.label}
                            </SelectItem>
                        ))}
                    </SelectGroup>
                </>
            )}
        </>
    );
}
