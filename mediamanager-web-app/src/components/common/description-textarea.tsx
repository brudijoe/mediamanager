import { useRef, type ComponentProps } from "react";
import { RotateCcw } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";

type DescriptionTextareaProps = Omit<ComponentProps<"textarea">, "value" | "onChange"> & {
    value: string;
    /** The description saved in Mediamanager; empty when there is none. */
    savedValue: string;
    onValueChange: (value: string) => void;
};

/**
 * A video's description with a button that brings back the saved text, so a
 * description cleared or overwritten by mistake is not lost before saving. The
 * extension's overlay has no "Cancel", so this is its only way back.
 */
export function DescriptionTextarea({ value, savedValue, onValueChange, ...props }: DescriptionTextareaProps) {
    const textarea = useRef<HTMLTextAreaElement>(null);
    // Nothing saved means nothing to bring back.
    const canRestore = savedValue !== "" && value !== savedValue;

    function restore() {
        onValueChange(savedValue);
        // The button disappears with the click; keep the focus in the field.
        textarea.current?.focus();
    }

    return (
        <InputGroup>
            <InputGroupTextarea
                ref={textarea}
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                {...props}
            />
            {/* Like "Clear search" in the toolbar: theme colors, a name, keyboard focus. */}
            {canRestore && (
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        size="icon-xs"
                        variant="ghost"
                        aria-label="Restore the saved description"
                        title="Restore the saved description"
                        onClick={restore}
                    >
                        <RotateCcw />
                    </InputGroupButton>
                </InputGroupAddon>
            )}
        </InputGroup>
    );
}
