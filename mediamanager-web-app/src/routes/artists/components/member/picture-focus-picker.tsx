import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { User } from "lucide-react";
import { ProfilePicture } from "@/components/common/profile-picture";
import { focusCircle, focusFromClick, moveFocus, type ImageFocus } from "@/lib/image-focus";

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
 * Shows the whole picture with the avatar's circle on top. A click on the face (or the
 * arrow keys) moves the circle there; the small avatar next to it shows the result.
 */
export function PictureFocusPicker({ imageFile, name, focus, onFocusChange }: PictureFocusPickerProps) {
    // The picture's real size, known once it has loaded; the circle needs its aspect ratio.
    const [size, setSize] = useState<{ width: number; height: number } | null>(null);

    function handleClick(event: MouseEvent<HTMLButtonElement>) {
        // Enter and Space also fire a click, but without a position.
        if (!size || event.detail === 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        const clickedX = (event.clientX - box.left) / box.width;
        const clickedY = (event.clientY - box.top) / box.height;
        onFocusChange(focusFromClick(clickedX, clickedY, size.width, size.height));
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

    return (
        <div className="flex items-start gap-3">
            <button
                type="button"
                id="member-picture-focus"
                aria-label={`Picture focus: ${focus.x} % from the left, ${focus.y} % from the top`}
                className="relative min-w-0 cursor-crosshair overflow-hidden rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                onClick={handleClick}
                onKeyDown={handleKeyDown}
            >
                <img
                    src={`/api/images/${imageFile}`}
                    alt=""
                    className="block max-h-40 max-w-full sm:max-h-64"
                    onLoad={(event) => {
                        const image = event.currentTarget;
                        setSize({ width: image.naturalWidth, height: image.naturalHeight });
                    }}
                />
                {circle}
            </button>
            <ProfilePicture imageFile={imageFile} name={name} placeholderIcon={User} focus={focus} className="size-16" />
        </div>
    );
}
