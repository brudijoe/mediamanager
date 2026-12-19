import { useId, useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatYouTubeTimestamp, parseYouTubeTimestamp } from "@/lib/youtube-timestamp";

type TimeInputProps = {
    label: string;
    seconds: number | null;
    onChange: (seconds: number) => void;
};

/** A time like "09:25"; the change is applied when the field loses the focus or on Enter. */
export function TimeInput({ label, seconds, onChange }: TimeInputProps) {
    const id = useId();
    const formatted = seconds === null ? "" : formatYouTubeTimestamp(seconds);
    // Null while the user is not typing, so a time set with a button shows up at once.
    const [draft, setDraft] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);

    function commit() {
        if (draft === null) {
            return;
        }
        const parsed = parseYouTubeTimestamp(draft);
        if (parsed === null) {
            setInvalid(draft.trim() !== "");
            return;
        }
        setInvalid(false);
        setDraft(null);
        onChange(parsed);
    }

    return (
        // The label left of the field, so start and end with their clock buttons fit in one line.
        <Field orientation="horizontal" className="w-auto items-center gap-2">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
                id={id}
                className="w-20"
                value={draft ?? formatted}
                placeholder="--:--"
                inputMode="numeric"
                aria-invalid={invalid}
                title={invalid ? "Enter minutes:seconds, e.g. 09:25." : undefined}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commit}
                onKeyDown={(event) => {
                    if (event.key === "Enter") {
                        commit();
                    }
                }}
            />
        </Field>
    );
}
