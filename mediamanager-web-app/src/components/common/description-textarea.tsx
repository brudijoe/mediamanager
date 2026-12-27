import { useRef, type ComponentProps } from "react";
import { ArrowRightToLine, Sparkles } from "lucide-react";
import { cn } from "cn";
import { UndoIconButton } from "@/components/common/undo-icon-button";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";

type DescriptionTextareaProps = Omit<ComponentProps<"textarea">, "value" | "onChange"> & {
    value: string;
    /** The description saved in Mediamanager; empty when there is none. */
    savedValue: string;
    /** The title of the video's only highlight, offered as its description; empty or left out when there is none. */
    highlightTitle?: string;
    /** The name shown as the placeholder, offered as real text while the field is empty; empty or left out when there is none. */
    suggestion?: string;
    onValueChange: (value: string) => void;
};

/**
 * A description with a button in it that fills in the suggested text (a button and not the
 * Tab key, which moves to the next field), and buttons below it: one brings back the saved text, so a
 * description cleared or overwritten by mistake is not lost before saving (the
 * extension's overlay has no "Cancel", so this is its only way back); the
 * other takes over the title of a video's only highlight.
 */
export function DescriptionTextarea({ value, savedValue, highlightTitle = "", suggestion = "", onValueChange, className, ...props }: DescriptionTextareaProps) {
    const textarea = useRef<HTMLTextAreaElement>(null);

    function use(text: string) {
        onValueChange(text);
        // The button disappears or turns disabled with the click; keep the focus in the field.
        textarea.current?.focus();
    }

    // Only once the text differs: an unchanged description has nothing to bring back,
    // and a button that is always there costs a line (most of all in the low extension overlay).
    const canRestore = savedValue !== "" && value !== savedValue;

    // Only in an empty field, so it never replaces typed text or takes room from it.
    const canFillIn = suggestion !== "" && value === "";

    return (
        <>
            <InputGroup>
                <InputGroupTextarea
                    ref={textarea}
                    value={value}
                    onChange={(event) => onValueChange(event.target.value)}
                    // The field grows with its text; shadcn's two-line minimum left an empty line under a short one.
                    className={cn("min-h-0", className)}
                    {...props}
                />
                {canFillIn && (
                    <InputGroupAddon align="inline-end">
                        <InputGroupButton size="icon-xs" aria-label="Fill in suggested description" onClick={() => use(suggestion)}>
                            <ArrowRightToLine />
                        </InputGroupButton>
                    </InputGroupAddon>
                )}
            </InputGroup>
            {/* Below the field: appearing inside the field made the text wrap anew while typing. */}
            {(canRestore || highlightTitle !== "") && (
                <div className="flex flex-wrap gap-1">
                    {canRestore && (
                        <UndoIconButton label="Undo description changes" onClick={() => use(savedValue)} />
                    )}
                    {highlightTitle !== "" && (
                        <Button type="button" size="sm" variant="ghost" disabled={value === highlightTitle} onClick={() => use(highlightTitle)}>
                            <Sparkles />
                            Use highlight title
                        </Button>
                    )}
                </div>
            )}
        </>
    );
}
