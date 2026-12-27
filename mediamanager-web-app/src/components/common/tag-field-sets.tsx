import { ChoiceChips } from "@/components/common/choice-chips";
import { InfoLine } from "@/components/common/info-line";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { tagGroupInfo, type TagField } from "@/lib/tag-groups";

type TagFieldSetsProps = {
    fields: TagField[];
    onToggle: (name: string) => void;
    /** Hides a single field's name when a button above already says it (extension). */
    hideSingleLegend?: boolean;
};

/** "Topics", "Moments" and "Keywords" as chips, for the app's dialogs and the extension. */
export function TagFieldSets({ fields, onToggle, hideSingleLegend = false }: TagFieldSetsProps) {
    const legendHidden = hideSingleLegend && fields.length === 1;

    return fields.map(({ group, names, selected, locked }) => {
        const info = tagGroupInfo(group);
        return (
            <FieldSet key={group} className="gap-2">
                <FieldLegend variant="label" className={legendHidden ? "sr-only" : undefined}>{info.label}</FieldLegend>
                {names.length === 0 && (
                    <p className="text-sm text-muted-foreground">No {info.plural} yet. Add them on the Tags page.</p>
                )}
                <ChoiceChips
                    kind="keyword"
                    options={names.map((name) => ({ value: name, label: name }))}
                    selected={selected}
                    locked={locked}
                    onToggle={onToggle}
                />
                {locked.length > 0 && (
                    <InfoLine>
                        Keywords of highlights are added automatically and can only be changed there.
                    </InfoLine>
                )}
            </FieldSet>
        );
    });
}
