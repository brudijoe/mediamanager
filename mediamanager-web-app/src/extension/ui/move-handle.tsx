import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { GripHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clampPosition, positionAfterDrag, type OverlayRoom } from "../lib/overlay-position";

// How far an arrow key moves the overlay: a twentieth of the room.
const KEY_STEP = 0.05;

type MoveHandleProps = {
    /** Where the overlay is now, after it was kept inside the player. */
    currentPosition: () => number;
    /** The room the overlay moves in, measured when the user starts moving it. */
    measureRoom: () => OverlayRoom;
    /** While dragging, many times per second. */
    onMove: (position: number) => void;
    /** Once at the end, to remember the place. */
    onMoveEnd: (position: number) => void;
};

/**
 * The grip in the overlay's header: drag it (or press the arrow keys) to move
 * the overlay up or down inside the player; a double click puts it back at
 * the bottom.
 */
export function MoveHandle({ currentPosition, measureRoom, onMove, onMoveEnd }: MoveHandleProps) {
    const drag = useRef<{ startY: number; start: number; room: OverlayRoom; position: number } | null>(null);

    function startDrag(event: PointerEvent<HTMLButtonElement>) {
        // Keeps getting the moves when the pointer leaves the small grip.
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = currentPosition();
        drag.current = { startY: event.clientY, start, room: measureRoom(), position: start };
    }

    function moveDrag(event: PointerEvent<HTMLButtonElement>) {
        if (!drag.current) {
            return;
        }
        drag.current.position = positionAfterDrag(drag.current.start, event.clientY - drag.current.startY, drag.current.room);
        onMove(drag.current.position);
    }

    function endDrag() {
        if (!drag.current) {
            return;
        }
        onMoveEnd(drag.current.position);
        drag.current = null;
    }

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
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={moveWithKeys}
            onDoubleClick={() => onMoveEnd(0)}
        >
            <GripHorizontal />
        </Button>
    );
}
