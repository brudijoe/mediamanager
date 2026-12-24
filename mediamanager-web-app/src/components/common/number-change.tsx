import { cn } from "cn";

type NumberChangeProps = {
    /** Change since the period before; not 0. */
    change: number;
    /** Formats the number without its sign, e.g. "0.80". */
    formatNumber: (value: number) => string;
};

/** "+12" in green, "−3" in red: how a number changed since the week, month or year before. */
export function NumberChange({ change, formatNumber }: NumberChangeProps) {
    let text = `−${formatNumber(Math.abs(change))}`;
    if (change > 0) {
        text = `+${formatNumber(change)}`;
    }
    return <span className={cn("text-sm", change > 0 ? "text-success" : "text-destructive")}>{text}</span>;
}
