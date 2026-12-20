import { useRef, type PointerEvent } from "react";
import { positionAfterDrag, type OverlayRoom } from "../lib/overlay-position";

export type OverlayDragOptions = {
    /** Where the overlay is now, after it was kept inside the player. */
    currentPosition: () => number;
    /** The room the overlay moves in, measured when the user starts moving it. */
    measureRoom: () => OverlayRoom;
    /** While dragging, many times per second. */
    onMove: (position: number) => void;
    /** Once at the end, to remember the place; not called for a click without a move. */
    onMoveEnd: (position: number) => void;
};

/**
 * Pointer handlers that move the overlay up or down while dragging. Shared by
 * the grip and the header, so the overlay can be grabbed anywhere up there.
 */
export function useOverlayDrag({ currentPosition, measureRoom, onMove, onMoveEnd }: OverlayDragOptions) {
    const drag = useRef<{ startY: number; start: number; room: OverlayRoom; position: number } | null>(null);

    function onPointerDown(event: PointerEvent<HTMLElement>) {
        // Keeps getting the moves when the pointer leaves the element.
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = currentPosition();
        drag.current = { startY: event.clientY, start, room: measureRoom(), position: start };
    }

    function onPointerMove(event: PointerEvent<HTMLElement>) {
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
        const { start, position } = drag.current;
        drag.current = null;
        if (position !== start) {
            onMoveEnd(position);
        }
    }

    return { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag };
}
