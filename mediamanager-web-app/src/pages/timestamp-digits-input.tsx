import { cn } from "cn";
import { useRef, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from "react";

import { Input } from "@/components/ui/input";
import { applyTypedDigit } from "@/lib/youtube-timestamp";

/** Screen reader name of one box, e.g. "Minutes, digit 2". */
function digitLabel(index: number, hourDigits: number): string {
    if (index < hourDigits) return `Hours, digit ${index + 1}`;
    if (index < hourDigits + 2) return `Minutes, digit ${index - hourDigits + 1}`;
    return `Seconds, digit ${index - hourDigits - 1}`;
}

/**
 * Finds the digit the user just typed. The box usually has its old digit selected,
 * so the new value is only the new digit. If the cursor sat next to the old digit
 * instead, the value has both and we keep the one that is not the old digit.
 */
function typedDigit(value: string, oldDigit: string): string {
    const digits = value.replace(/\D/g, "");
    if (digits.length <= 1) return digits;
    if (digits.startsWith(oldDigit)) return digits.slice(-1);
    return digits[0];
}

function Colon({ compact }: { compact: boolean }) {
    return <span aria-hidden="true" className={compact ? "text-sm font-semibold" : "text-lg font-semibold"}>:</span>;
}

// Large boxes for the resume dialog, where the time is the only field. The compact
// ones fit start and end side by side in a form and in the extension's one-line row.
const boxClassName = "h-10 w-9 px-0 text-center text-base md:text-base";
const compactBoxClassName = "h-8 w-6 px-0 text-center text-sm md:text-sm";

/**
 * One box per digit with fixed colons, e.g. [1][5]:[3][8] or [1]:[0][2]:[0][5].
 * `digits` has one entry per box; an empty string is an empty box.
 */
export function TimestampDigitsInput({
    label,
    digits,
    hourDigits,
    maxSeconds = null,
    invalid,
    compact = false,
    onChange,
}: {
    /** Name for screen readers; the dialog shows no visible label, the boxes speak for themselves. */
    label: string;
    digits: string[];
    hourDigits: number;
    /** Latest allowed time, e.g. the video duration. Typed and pasted digits are lowered to stay within it. */
    maxSeconds?: number | null;
    invalid: boolean;
    /** Smaller boxes, for a form with more fields than the time. */
    compact?: boolean;
    onChange: (digits: string[]) => void;
}) {
    const digitCount = hourDigits + 4;
    const inputs = useRef<(HTMLInputElement | null)[]>([]);

    function focusDigit(index: number) {
        const input = inputs.current[index];
        if (!input) return;

        input.focus();
        // Selecting the digit lets the next key overwrite it.
        input.select();
    }

    /** The current digits with exactly one entry per box. */
    function allDigits(): string[] {
        const result = [];
        for (let index = 0; index < digitCount; index++) {
            result.push(digits[index] ?? "");
        }
        return result;
    }

    function clearDigit(index: number) {
        const nextDigits = allDigits();
        nextDigits[index] = "";
        onChange(nextDigits);
    }

    /** Focuses the box after `index`, or leaves the input after the last box. */
    function moveOnFrom(index: number) {
        if (index < digitCount - 1) {
            focusDigit(index + 1);
            return;
        }

        // The last digit finishes the time, so drop focus and selection to show it is done.
        inputs.current[index]?.blur();
    }

    function setDigitAndMoveOn(index: number, digit: string) {
        onChange(applyTypedDigit(allDigits(), index, digit, hourDigits, maxSeconds));
        moveOnFrom(index);
    }

    // Phone keyboards often do not report the pressed key in keydown, so typing also
    // arrives here. Deleting the digit (e.g. Backspace on a phone) clears the box.
    function handleChange(index: number, event: ChangeEvent<HTMLInputElement>) {
        const value = event.target.value;
        if (value === "") {
            clearDigit(index);
            return;
        }

        const digit = typedDigit(value, digits[index] ?? "");
        if (digit !== "") setDigitAndMoveOn(index, digit);
    }

    function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
        // Handle digits here: typing the same digit again would not change the value,
        // so onChange would not fire and the focus would not move on.
        if (/^\d$/.test(event.key)) {
            event.preventDefault();
            setDigitAndMoveOn(index, event.key);
            return;
        }

        // Other single characters (letters, ":") would replace the digit, so ignore them.
        const isShortcut = event.ctrlKey || event.metaKey || event.altKey;
        if (event.key.length === 1 && !isShortcut) {
            event.preventDefault();
            return;
        }

        if (event.key === "ArrowLeft" && index > 0) {
            event.preventDefault();
            focusDigit(index - 1);
            return;
        }

        if (event.key === "ArrowRight" && index < digitCount - 1) {
            event.preventDefault();
            focusDigit(index + 1);
            return;
        }

        // In an empty box, Backspace clears the digit before it, like in a normal text field.
        if (event.key === "Backspace" && (digits[index] ?? "") === "" && index > 0) {
            event.preventDefault();
            clearDigit(index - 1);
            focusDigit(index - 1);
        }
    }

    function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
        event.preventDefault();
        // "15:38" fills four boxes, so drop everything that is not a digit.
        const pastedDigits = event.clipboardData.getData("text").replace(/\D/g, "").split("");
        if (pastedDigits.length === 0) return;

        // Put the digits in one by one, so each is corrected like a typed digit.
        let nextDigits = allDigits();
        pastedDigits.forEach((digit, offset) => {
            const digitIndex = index + offset;
            if (digitIndex < digitCount) {
                nextDigits = applyTypedDigit(nextDigits, digitIndex, digit, hourDigits, maxSeconds);
            }
        });
        onChange(nextDigits);
        moveOnFrom(Math.min(index + pastedDigits.length - 1, digitCount - 1));
    }

    function renderDigit(index: number) {
        return (
            <Input
                key={index}
                ref={(input) => {
                    inputs.current[index] = input;
                }}
                inputMode="numeric"
                autoComplete="off"
                aria-label={digitLabel(index, hourDigits)}
                aria-invalid={invalid}
                value={digits[index] ?? ""}
                // The digit stays selected so typing overwrites it, but the focus border is
                // enough to show which box is active, so hide the selection color.
                className={cn(compact ? compactBoxClassName : boxClassName, "selection:bg-transparent selection:text-foreground")}
                onFocus={(event) => event.currentTarget.select()}
                // A click places the cursor after focus already selected the digit, so select again.
                onClick={(event) => event.currentTarget.select()}
                onChange={(event) => handleChange(index, event)}
                onKeyDown={(event) => handleKeyDown(index, event)}
                onPaste={(event) => handlePaste(index, event)}
            />
        );
    }

    function renderDigitGroup(firstIndex: number, length: number) {
        const boxes = [];
        for (let offset = 0; offset < length; offset++) {
            boxes.push(renderDigit(firstIndex + offset));
        }
        return <div className={compact ? "flex gap-1" : "flex gap-1.5"}>{boxes}</div>;
    }

    return (
        <div role="group" aria-label={label} className={cn("flex items-center", compact ? "gap-1" : "gap-2")}>
            {hourDigits > 0 && (
                <>
                    {renderDigitGroup(0, hourDigits)}
                    <Colon compact={compact} />
                </>
            )}
            {renderDigitGroup(hourDigits, 2)}
            <Colon compact={compact} />
            {renderDigitGroup(hourDigits + 2, 2)}
        </div>
    );
}
