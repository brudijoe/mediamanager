import { CirclePlay } from "lucide-react";
import { Button } from "@/components/ui/button";

type TimestampButtonProps = {
    /** Visible time, e.g. "05:25" or "05:00 / 19:52". */
    time: string;
    /** Screen reader text, because the time alone does not say what the button does. */
    label: string;
    title?: string;
    onClick: () => void;
};

/** Play button that shows where the video starts, e.g. a watch position or a highlight. */
export function TimestampButton({ time, label, title, onClick }: TimestampButtonProps) {
    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            className="tabular-nums"
            aria-label={label}
            title={title}
            onClick={onClick}
        >
            <CirclePlay className="size-4" aria-hidden="true" />
            <span>{time}</span>
        </Button>
    );
}
