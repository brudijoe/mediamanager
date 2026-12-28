import { useId, type KeyboardEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { SeriesRuleDto } from "@/api/subscriptions";
import { ChoiceChips } from "@/components/common/choice-chips";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSeriesSuggestions } from "@/hooks/useSubscriptions";
import { addSeries, hasSeries } from "../rules";
import { RadioChips } from "./radio-chips";

const ACTIONS: Array<{ value: SeriesRuleDto["action"]; label: string }> = [
    { value: "show", label: "Show" },
    { value: "hide", label: "Hide" },
];

/** The longest name the backend accepts. */
const MAX_NAME_LENGTH = 100;

type SeriesFieldProps = {
    youtubeChannelId: string;
    series: SeriesRuleDto[];
    onChange: (series: SeriesRuleDto[]) => void;
    /** The text field. The dialog knows it, so saving does not lose a series typed without "Add series". */
    typedName: string;
    onTypedNameChange: (typedName: string) => void;
};

/** The series of a channel, each shown or hidden whatever its length, and suggestions from the titles. */
export function SeriesField({ youtubeChannelId, series, onChange, typedName, onTypedNameChange }: SeriesFieldProps) {
    const inputId = useId();
    const { data: suggestions = [], error: suggestionsError } = useSeriesSuggestions(youtubeChannelId);

    const isDuplicate = hasSeries(series, typedName);
    const openSuggestions = suggestions.filter((suggestion) => !hasSeries(series, suggestion.name));

    function addTyped() {
        if (isDuplicate) {
            return;
        }
        onChange(addSeries(series, typedName));
        onTypedNameChange("");
    }

    function addOnEnter(event: KeyboardEvent) {
        // Enter would save all rules instead. While a Korean syllable is still being typed it only ends that.
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            addTyped();
        }
    }

    function changeAction(changedName: string, action: SeriesRuleDto["action"]) {
        onChange(series.map((entry) => (entry.name === changedName ? { ...entry, action } : entry)));
    }

    return (
        <>
            {/* min-w-0: a fieldset is otherwise as wide as its longest word, over the dialog's edge. */}
            <FieldSet className="min-w-0 gap-3">
                <FieldLegend variant="label" className="mb-2">Series</FieldLegend>
                {series.length > 0 && (
                    <ul aria-label="Series" className="divide-y">
                        {series.map((entry) => (
                            <li key={entry.name} className="flex items-center gap-2 py-1.5 first:pt-0 last:pb-0">
                                <span className="min-w-0 flex-1 break-words">{entry.name}</span>
                                <div className="shrink-0">
                                    <RadioChips
                                        label={entry.name}
                                        options={ACTIONS}
                                        value={entry.action}
                                        onValueChange={(action) => changeAction(entry.name, action)}
                                    />
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className={destructiveGhostClassName}
                                    aria-label={`Remove ${entry.name}`}
                                    title="Remove series"
                                    onClick={() => onChange(series.filter((other) => other.name !== entry.name))}
                                >
                                    <Trash2 aria-hidden="true" />
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
                <Field className="gap-2">
                    <FieldLabel htmlFor={inputId} className="sr-only">Text in the title</FieldLabel>
                    <div className="flex gap-2">
                        <Input
                            id={inputId}
                            placeholder="Text in the title, e.g. SIGNAL"
                            value={typedName}
                            maxLength={MAX_NAME_LENGTH}
                            aria-invalid={isDuplicate}
                            onChange={(event) => onTypedNameChange(event.target.value)}
                            onKeyDown={addOnEnter}
                        />
                        <Button type="button" variant="outline" disabled={typedName.trim() === "" || isDuplicate} onClick={addTyped}>
                            <Plus aria-hidden="true" />
                            Add series
                        </Button>
                    </div>
                    <FieldError>{isDuplicate && "This series is already in the list."}</FieldError>
                </Field>
                <FieldError>{suggestionsError?.message}</FieldError>
            </FieldSet>
            {openSuggestions.length > 0 && (
                <FieldSet className="min-w-0 gap-0">
                    <FieldLegend variant="label" className="mb-2">Suggested series</FieldLegend>
                    <ChoiceChips
                        kind="keyword"
                        options={openSuggestions.map((suggestion) => ({
                            value: suggestion.name,
                            label: `${suggestion.name} ${suggestion.videoCount}`,
                        }))}
                        selected={[]}
                        onToggle={(name) => onChange(addSeries(series, name))}
                    />
                </FieldSet>
            )}
        </>
    );
}
