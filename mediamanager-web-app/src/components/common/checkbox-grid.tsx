import { useId, useLayoutEffect, useRef, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";

type CheckboxGridProps<T extends string | number> = {
    options: { value: T; label: string }[];
    selected: T[];
    onToggle: (value: T) => void;
    /** Shown checked, but cannot be changed here (e.g. keywords that come from highlights). */
    locked?: T[];
};

// Checkbox (16px) and the gap to its label (8px), plus 1px so a rounded width never wraps.
const CHECKBOX_WIDTH = 25;

let measuringCanvas: HTMLCanvasElement | null = null;

/** The width of the text in this font, measured without layout, so it also works in a hidden panel. */
function textWidth(text: string, font: string): number {
    measuringCanvas ??= document.createElement("canvas");
    const context = measuringCanvas.getContext("2d");
    if (!context) {
        return 0;
    }
    context.font = font;
    return context.measureText(text).width;
}

/** Measures the longest label in the labels' own font; null until it is measured. */
function useWidestLabel(labels: string[]) {
    const gridRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState<number | null>(null);
    // A string, so the effect runs only when the labels change, not on every render.
    const labelKey = labels.join("\n");

    useLayoutEffect(() => {
        let active = true;
        function measure() {
            const label = gridRef.current?.querySelector("label");
            if (!active || !label) {
                return;
            }
            const style = getComputedStyle(label);
            const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            const widths = labelKey.split("\n").map((text) => textWidth(text, font));
            setWidth(Math.ceil(Math.max(0, ...widths)));
        }
        measure();
        // The web font may still be loading; measure again once it is there.
        void document.fonts.ready.then(measure);
        return () => {
            active = false;
        };
    }, [labelKey]);

    return { gridRef, width };
}

/**
 * Checkboxes in columns that are as wide as the longest label, so short names
 * leave no wide gaps and as many columns fit as there is room for. All
 * choices stay visible, and nothing opens a popup (the extension's overlay
 * cannot show one).
 */
export function CheckboxGrid<T extends string | number>({ options, selected, onToggle, locked = [] }: CheckboxGridProps<T>) {
    const idPrefix = useId();
    const { gridRef, width } = useWidestLabel(options.map((option) => option.label));
    // Until measured, two columns; a long label wraps instead of leaving the grid.
    let columns = "repeat(2, minmax(0, 1fr))";
    if (width !== null) {
        columns = `repeat(auto-fill, min(100%, ${width + CHECKBOX_WIDTH}px))`;
    }

    return (
        <div ref={gridRef} className="grid gap-x-4 gap-y-2" style={{ gridTemplateColumns: columns }}>
            {options.map((option) => {
                const id = `${idPrefix}-${option.value}`;
                const isLocked = locked.includes(option.value);
                return (
                    <Field key={option.value} orientation="horizontal" className="items-center gap-2">
                        <Checkbox
                            id={id}
                            checked={isLocked || selected.includes(option.value)}
                            disabled={isLocked}
                            onCheckedChange={() => onToggle(option.value)}
                        />
                        <FieldLabel htmlFor={id} className="min-w-0 font-normal break-words">
                            {option.label}
                        </FieldLabel>
                    </Field>
                );
            })}
        </div>
    );
}
