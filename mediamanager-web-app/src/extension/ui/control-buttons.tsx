import type { ReactNode } from "react";
import { Bookmark, BookmarkCheck, BookmarkPlus } from "lucide-react";

// YouTube's CSS sizes and pads every SVG in its buttons (12px left and right),
// which left a wide gap between icon and text; inline values win over it.
const ICON_STYLE = { width: "16px", height: "16px", padding: 0, margin: 0, flexShrink: 0 };

type ControlButtonsProps = {
    /** The overlay is open. */
    open: boolean;
    /** A scene waits for its end. */
    recording: boolean;
    onStart: () => void;
    onEnd: () => void;
    onToggle: () => void;
};

type ControlButtonProps = {
    label: string;
    /** The full name, when the label is short (YouTube shows no tooltip of its own here). */
    title?: string;
    pressed?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: ReactNode;
};

/**
 * YouTube's own class gives the button the hover of the other controls; the
 * name sits next to the icon, because the extension only runs on the desktop,
 * where there is room for it.
 */
function ControlButton({ label, title, pressed, disabled, onClick, children }: ControlButtonProps) {
    return (
        <button
            type="button"
            className="ytp-button"
            title={title}
            aria-pressed={pressed}
            disabled={disabled}
            // Spaced like the app's buttons with an icon ("+ Add YouTube channel"):
            // 16px icon, 6px gap, 8px before the icon and 10px after the text.
            // The shared pill around the buttons is set in content.tsx; they fill its height.
            style={{
                display: "flex",
                alignItems: "center",
                width: "auto",
                height: "100%",
                padding: "0 10px 0 8px",
                fontSize: "14px",
                fontWeight: 500,
                whiteSpace: "nowrap",
            }}
            onClick={onClick}
        >
            {/* Only the content fades while disabled; the pill stays, so it is still seen on white. */}
            <span style={{ display: "flex", alignItems: "center", gap: "6px", opacity: disabled ? 0.4 : 1 }}>
                {children}
                {label}
            </span>
        </button>
    );
}

/**
 * Start and end a scene, right of YouTube's time display. "Start scene" keeps
 * the overlay closed, "End scene" pauses the video and opens it, because then
 * the scene is ready to be filled in (see ScenesOverlay).
 */
export function ControlButtons({ open, recording, onStart, onEnd, onToggle }: ControlButtonsProps) {
    return (
        <>
            <ControlButton label="Start scene" onClick={onStart}>
                {/* Amber like the scenes on the timeline, while one waits for its end. */}
                <BookmarkPlus style={ICON_STYLE} color={recording ? "oklch(0.828 0.189 84.429)" : "white"} />
            </ControlButton>
            <ControlButton label="End scene" disabled={!recording} onClick={onEnd}>
                <BookmarkCheck style={ICON_STYLE} color="white" />
            </ControlButton>
            {/* "MM" keeps the row short; the title spells it out. */}
            <ControlButton label="MM" title="Mediamanager" pressed={open} onClick={onToggle}>
                <Bookmark style={ICON_STYLE} color="white" fill={open ? "white" : "none"} />
            </ControlButton>
        </>
    );
}
