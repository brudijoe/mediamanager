import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { toggleItem } from "../lib/scenes";
import { ChoiceChips } from "@/components/common/choice-chips";

type KeywordPickerProps = {
    selected: string[];
    keywords: string[];
    onChange: (keywords: string[]) => void;
    /** Keywords of the video's highlights: shown checked, changed only on the highlight. */
    locked?: string[];
};

/**
 * The keywords that fit the video as chips, like in the app. New keywords are added in the
 * app only, so the list stays small and tidy.
 */
export function KeywordPicker({ selected, keywords, onChange, locked }: KeywordPickerProps) {
    // A chosen one stays visible although it is in another group, so it can be removed.
    const names = [...new Set([...keywords, ...selected])];

    return (
        <FieldSet className="gap-2">
            <FieldLegend variant="label">Keywords</FieldLegend>
            {names.length === 0 && <p className="text-sm text-muted-foreground">No keywords yet.</p>}
            <ChoiceChips
                kind="keyword"
                options={names.map((keyword) => ({ value: keyword, label: keyword }))}
                selected={selected}
                onToggle={(keyword) => onChange(toggleItem(selected, keyword))}
                locked={locked}
            />
            {locked && locked.length > 0 && (
                <FieldDescription>Keywords of highlights are added automatically and can only be changed there.</FieldDescription>
            )}
        </FieldSet>
    );
}
