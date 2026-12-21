import { useRef, type ComponentProps } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type DescriptionTextareaProps = Omit<ComponentProps<"textarea">, "value" | "onChange"> & {
    value: string;
    /** The description saved in Mediamanager; empty when there is none. */
    savedValue: string;
    onValueChange: (value: string) => void;
};

/**
 * A video's description with a button below it that brings back the saved
 * text, so a description cleared or overwritten by mistake is not lost before
 * saving. The extension's overlay has no "Cancel", so this is its only way back.
 */
export function DescriptionTextarea({ value, savedValue, onValueChange, ...props }: DescriptionTextareaProps) {
    const textarea = useRef<HTMLTextAreaElement>(null);

    function restore() {
        onValueChange(savedValue);
        // The button turns disabled with the click; keep the focus in the field.
        textarea.current?.focus();
    }

    return (
        <>
            <Textarea
                ref={textarea}
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                {...props}
            />
            {/* Below the field and always there while something is saved: appearing
                inside the field made the text wrap anew while typing. */}
            {savedValue !== "" && (
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="self-start"
                    disabled={value === savedValue}
                    onClick={restore}
                >
                    <RotateCcw />
                    Restore saved description
                </Button>
            )}
        </>
    );
}
