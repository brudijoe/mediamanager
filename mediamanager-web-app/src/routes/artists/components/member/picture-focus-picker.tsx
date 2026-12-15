import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { User } from "lucide-react";
import { ProfilePicture } from "@/components/common/profile-picture";
import {
    dragCircle,
    dragInAvatar,
    focusCircle,
    focusFromClick,
    isInsideCircle,
    moveFocus,
    type ImageFocus,
} from "@/lib/image-focus";

type PictureFocusPickerProps = {
    /** The stored picture, e.g. "members/<uuid>.jpg". */
    imageFile: string;
    name: string;
    focus: ImageFocus;
    onFocusChange: (focus: ImageFocus) => void;
};

// Arrow keys move the focus in steps of this many percent.
const KEY_STEP = 5;

const KEY_STEPS: Record<string, [number, number]> = {
    ArrowLeft: [-KEY_STEP, 0],
    ArrowRight: [KEY_STEP, 0],
    ArrowUp: [0, -KEY_STEP],
    ArrowDown: [0, KEY_STEP],
};

/**
 * Calls `onMove` with the distance from the press (in pixels) until the button is let go.
 * Listens on the window, so the drag goes on when the pointer leaves the picture.
 */
function followPointer(event: PointerEvent, onMove: (movedX: number, movedY: number) => void) {
    const startX = event.clientX;
    const startY = event.clientY;

    function handleMove(moveEvent: globalThis.PointerEvent) {
        onMove(moveEvent.clientX - startX, moveEvent.clientY - startY);
    }
    function stop() {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", stop);
        window.removeEventListener("pointercancel", stop);
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
}

/**
 * Shows the whole picture with the avatar's circle on top, and the round avatar next to it.
 * Drag the circle (or click the face) on the picture, drag the picture inside the avatar,
 * or use the arrow keys.
 */
export function PictureFocusPicker({ imageFile, name, focus, onFocusChange }: PictureFocusPickerProps) {
    // The picture's real size, known once it has loaded; the circle needs its aspect ratio.
    const [size, setSize] = useState<{ width: number; height: number } | null>(null);

    function handlePicturePointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (!size || event.button !== 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        const pointX = (event.clientX - box.left) / box.width;
        const pointY = (event.clientY - box.top) / box.height;

        // A press next to the circle moves it there first; then it follows the pointer.
        let start = focus;
        if (!isInsideCircle(focus, pointX, pointY, size.width, size.height)) {
            start = focusFromClick(pointX, pointY, size.width, size.height);
            onFocusChange(start);
        }
        followPointer(event, (movedX, movedY) => {
            onFocusChange(dragCircle(start, movedX / box.width, movedY / box.height, size.width, size.height));
        });
    }

    function handleAvatarPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (!size || event.button !== 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        const start = focus;
        followPointer(event, (movedX, movedY) => {
            onFocusChange(dragInAvatar(start, movedX / box.width, movedY / box.height, size.width, size.height));
        });
    }

    function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        const step = KEY_STEPS[event.key];
        if (!step) return;
        event.preventDefault();
        onFocusChange(moveFocus(focus, step[0], step[1]));
    }

    let circle = null;
    if (size) {
        const position = focusCircle(focus, size.width, size.height);
        circle = (
            <span
                aria-hidden="true"
                className="pointer-events-none absolute rounded-full border-2 border-primary"
                style={{
                    left: `${position.left}%`,
                    top: `${position.top}%`,
                    width: `${position.width}%`,
                    height: `${position.height}%`,
                }}
            />
        );
    }

    // touch-none: on phones a drag moves the focus instead of scrolling the dialog.
    // onDragStart: stops the browser's own picture drag (the "not allowed" cursor).
    return (
        <div className="flex items-start gap-3">
            <button
                type="button"
                id="member-picture-focus"
                aria-label={`Picture focus: ${focus.x} % from the left, ${focus.y} % from the top`}
                className="relative min-w-0 cursor-move touch-none overflow-hidden rounded-md outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50"
                onPointerDown={handlePicturePointerDown}
                onDragStart={(event) => event.preventDefault()}
                onKeyDown={handleKeyDown}
            >
                <img
                    src={`/api/images/${imageFile}`}
                    alt=""
                    draggable={false}
                    className="block max-h-40 max-w-full sm:max-h-64"
                    onLoad={(event) => {
                        const image = event.currentTarget;
                        setSize({ width: image.naturalWidth, height: image.naturalHeight });
                    }}
                />
                {circle}
            </button>
            <div
                className="shrink-0 cursor-move touch-none select-none"
                onPointerDown={handleAvatarPointerDown}
                onDragStart={(event) => event.preventDefault()}
            >
                <ProfilePicture imageFile={imageFile} name={name} placeholderIcon={User} focus={focus} className="size-24" />
            </div>
        </div>
    );
}
