import { ChoiceChips } from "@/components/common/choice-chips";
import { FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";

type KeywordChipsProps = {
    selected: string[];
    onChange: (keywords: string[]) => void;
    /** Shown as chosen but not editable, e.g. keywords that come from a highlight. */
    lockedKeywords?: string[];
};

/** Chips of all keywords from the keyword list (GET /keywords). */
export function KeywordChips({ selected, onChange, lockedKeywords = [] }: KeywordChipsProps) {
    const { data: keywords = [], isPending, isError } = useKeywords({ throwOnError: false });

    if (isPending) {
        return <Skeleton role="status" aria-label="Loading keywords" className="h-16 w-full" />;
    }
    if (isError) {
        return <FieldError>Keywords could not be loaded.</FieldError>;
    }

    // Keep saved keywords visible even if the list does not have them (yet).
    const names = keywords.map((keyword) => keyword.name);
    const extraNames = [...selected, ...lockedKeywords].filter((name) => !names.includes(name));
    const allNames = [...names, ...new Set(extraNames)];

    if (allNames.length === 0) {
        return <p className="text-sm text-muted-foreground">No keywords yet.</p>;
    }

    function toggle(name: string, checked: boolean) {
        if (checked) {
            onChange([...new Set([...selected, name])]);
        } else {
            onChange(selected.filter((value) => value !== name));
        }
    }

    return (
        <ChoiceChips
            kind="keyword"
            options={allNames.map((name) => ({ value: name, label: name }))}
            selected={selected}
            locked={lockedKeywords}
            onToggle={(name) => toggle(name, !selected.includes(name))}
        />
    );
}
