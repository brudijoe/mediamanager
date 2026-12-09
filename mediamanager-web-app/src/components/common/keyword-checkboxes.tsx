import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";

type KeywordCheckboxesProps = {
    /** Makes the checkbox ids unique when several dialogs are on one page. */
    idPrefix: string;
    selected: string[];
    onChange: (keywords: string[]) => void;
    /** Shown checked but not editable, e.g. keywords that come from a highlight. */
    lockedKeywords?: string[];
};

/** Checkbox list of all keywords from the keyword list (GET /keywords). */
export function KeywordCheckboxes({ idPrefix, selected, onChange, lockedKeywords = [] }: KeywordCheckboxesProps) {
    const { data: keywords = [], isPending, isError } = useKeywords({ throwOnError: false });

    if (isPending) {
        return <Skeleton role="status" aria-label="Loading keywords" className="h-16 w-full" />;
    }
    if (isError) {
        return <p role="alert" className="text-sm text-destructive">Keywords could not be loaded.</p>;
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
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {allNames.map((name) => {
                const id = `${idPrefix}-${name}`;
                const locked = lockedKeywords.includes(name);
                return (
                    <Field key={name} orientation="horizontal" className="items-center gap-2">
                        <Checkbox
                            id={id}
                            checked={locked || selected.includes(name)}
                            disabled={locked}
                            onCheckedChange={(checked) => toggle(name, checked)}
                        />
                        <FieldLabel htmlFor={id} className="min-w-0 font-normal break-words">
                            {name}
                        </FieldLabel>
                    </Field>
                );
            })}
        </div>
    );
}
