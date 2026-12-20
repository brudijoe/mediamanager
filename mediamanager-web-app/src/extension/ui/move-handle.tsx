import type { KeyboardEvent } from "react";
import { Move } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BOTTOM_LEFT, clampPosition } from "../lib/overlay-position";
import { useOverlayDrag, type OverlayDragOptions } from "./use-overlay-drag";

// How far an arrow key moves the overlay: a twentieth of the room.
const KEY_STEP = 0.05;

// Up and right make the shares larger (see overlay-position.ts).
const KEY_MOVES: Record<string, { x: number; y: number }> = {
    ArrowUp: { x: 0, y: KEY_STEP },
    ArrowDown: { x: 0, y: -KEY_STEP },
    ArrowLeft: { x: -KEY_STEP, y: 0 },
    ArrowRight: { x: KEY_STEP, y: 0 },
};

type MoveHandleProps = OverlayDragOptions;

/**
 * The grip in the overlay's header: drag it (or press the arrow keys) to move
 * the overlay anywhere inside the player; a double click puts it back at
 * the bottom left. The header can be dragged too (ScenesOverlay); the grip shows
 * that, and keyboard users need it, because a header takes no focus.
 */
export function MoveHandle(props: MoveHandleProps) {
    const { currentPosition, measureRoom, onMoveEnd } = props;
    const dragHandlers = useOverlayDrag(props);

    function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
        const move = KEY_MOVES[event.key];
        if (!move) {
            return;
        }
        event.preventDefault();
        const now = currentPosition();
        onMoveEnd(clampPosition({ x: now.x + move.x, y: now.y + move.y }, measureRoom()));
    }

    return (
        <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Move Mediamanager"
            title="Drag to move; double-click puts it back at the bottom left"
            // touch-none: a drag on a touch screen moves the overlay instead of scrolling the page.
            className="touch-none"
            {...dragHandlers}
            onKeyDown={moveWithKeys}
            onDoubleClick={() => onMoveEnd(BOTTOM_LEFT)}
        >
            <Move />
        </Button>
    );
}
