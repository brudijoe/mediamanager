import type { KeyboardEvent } from "react";
import { GripHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clampPosition } from "../lib/overlay-position";
import { useOverlayDrag, type OverlayDragOptions } from "./use-overlay-drag";

// How far an arrow key moves the overlay: a twentieth of the room.
const KEY_STEP = 0.05;

type MoveHandleProps = OverlayDragOptions;

/**
 * The grip in the overlay's header: drag it (or press the arrow keys) to move
 * the overlay up or down inside the player; a double click puts it back at
 * the bottom. The header can be dragged too (ScenesOverlay); the grip shows
 * that, and keyboard users need it, because a header takes no focus.
 */
export function MoveHandle(props: MoveHandleProps) {
    const { currentPosition, measureRoom, onMoveEnd } = props;
    const dragHandlers = useOverlayDrag(props);

    function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
        let step = 0;
        if (event.key === "ArrowUp") {
            step = KEY_STEP;
        }
        if (event.key === "ArrowDown") {
            step = -KEY_STEP;
        }
        if (step === 0) {
            return;
        }
        event.preventDefault();
        onMoveEnd(clampPosition(currentPosition() + step, measureRoom()));
    }

    return (
        <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Move Mediamanager"
            title="Drag to move up or down; double-click puts it back at the bottom"
            // touch-none: a drag on a touch screen moves the overlay instead of scrolling the page.
            className="cursor-ns-resize touch-none"
            {...dragHandlers}
            onKeyDown={moveWithKeys}
            onDoubleClick={() => onMoveEnd(0)}
        >
            <GripHorizontal />
        </Button>
    );
}
