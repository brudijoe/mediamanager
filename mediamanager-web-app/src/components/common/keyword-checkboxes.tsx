import { CheckboxGrid } from "@/components/common/checkbox-grid";
import { FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";

type KeywordCheckboxesProps = {
    selected: string[];
    onChange: (keywords: string[]) => void;
    /** Shown checked but not editable, e.g. keywords that come from a highlight. */
    lockedKeywords?: string[];
};

/** Checkbox list of all keywords from the keyword list (GET /keywords). */
export function KeywordCheckboxes({ selected, onChange, lockedKeywords = [] }: KeywordCheckboxesProps) {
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
        <CheckboxGrid
            options={allNames.map((name) => ({ value: name, label: name }))}
            selected={selected}
            locked={lockedKeywords}
            onToggle={(name) => toggle(name, !selected.includes(name))}
        />
    );
}
