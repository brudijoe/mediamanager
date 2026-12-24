import { ChoiceChips } from "@/components/common/choice-chips";
import { FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";
import { keywordNamesIn, type KeywordGroup } from "@/lib/keyword-groups";

type KeywordChipsProps = {
    /** Only keywords of these groups are offered (ADR 0036). */
    groups: KeywordGroup[];
    selected: string[];
    onChange: (keywords: string[]) => void;
    /** Shown as chosen but not editable, e.g. keywords that come from a highlight. */
    lockedKeywords?: string[];
    /** Left out although they are in the groups, e.g. because another field shows them. */
    hiddenKeywords?: string[];
    /** Shown when there is nothing to choose. */
    emptyText?: string;
};

/** Chips of the keywords from the keyword list (GET /keywords) that fit here. */
export function KeywordChips({
    groups,
    selected,
    onChange,
    lockedKeywords = [],
    hiddenKeywords = [],
    emptyText = "No keywords yet. Add them on the Keywords page.",
}: KeywordChipsProps) {
    const { data: keywords = [], isPending, isError } = useKeywords({ throwOnError: false });

    if (isPending) {
        return <Skeleton role="status" aria-label="Loading keywords" className="h-16 w-full" />;
    }
    if (isError) {
        return <FieldError>Keywords could not be loaded.</FieldError>;
    }

    const names = keywordNamesIn(keywords, groups).filter((name) => !hiddenKeywords.includes(name));
    // Keep saved keywords visible even if they are in another group or not in the list (yet).
    const extraNames = [...selected, ...lockedKeywords].filter((name) => !names.includes(name));
    const allNames = [...names, ...new Set(extraNames)];

    if (allNames.length === 0) {
        return <p className="text-sm text-muted-foreground">{emptyText}</p>;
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
