import { createRoot, type Root } from "react-dom/client";
import { ControlsApp, OverlayApp } from "./overlay-app";
import overlayCss from "./ui/overlay.css?inline";
import { prepareShadowCss } from "./ui/shadow-css";
import { DATA_CHANGED_MESSAGE } from "./lib/notify-tabs";
import { announceDataChange, subscribeToView } from "./view-state";
import { removeRanges } from "./youtube-player";

const HOST_ID = "mediamanager-scenes-overlay";
const CONTROLS_ID = "mediamanager-scene-controls";
const DOCUMENT_STYLE_ID = "mediamanager-scenes-document-style";
// Space between the overlay and the player's edges and controls.
const GAP = 12;

const { shadowCss, documentCss } = prepareShadowCss(overlayCss);

subscribeToView(() => placeOverlay());

// The server reported a change (e.g. a highlight deleted in the app), so the overlay reloads.
chrome.runtime.onMessage.addListener((message: { type?: string } | null) => {
    if (message?.type === DATA_CHANGED_MESSAGE) {
        announceDataChange();
    }
});

// --- The overlay inside YouTube's player --------------------------------------

let mounted: { youtubeId: string; root: Root; host: HTMLElement; playerSize: ResizeObserver } | null = null;

function currentYouTubeId(): string | null {
    if (location.pathname !== "/watch") {
        return null;
    }
    return new URLSearchParams(location.search).get("v");
}

/** Keeps the overlay above YouTube's controls, so the timeline stays visible. */
function placeOverlay() {
    const host = mounted?.host;
    const player = host?.parentElement;
    if (!host || !player) {
        return;
    }
    const controls = player.querySelector(".ytp-chrome-bottom");
    let bottom = GAP;
    if (controls) {
        bottom += player.getBoundingClientRect().bottom - controls.getBoundingClientRect().top;
    }
    host.style.bottom = `${Math.max(bottom, GAP)}px`;
}

/**
 * Clicks, wheel and keys in the overlay must not reach the player: a click
 * would pause the video, a key would trigger YouTube's shortcuts (k, f, j, …).
 * Mouse moves pass, so the controls stay visible while the mouse is on the overlay.
 */
function isolateEvents(host: HTMLElement) {
    const types = ["keydown", "keyup", "keypress", "click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "wheel", "contextmenu"];
    for (const type of types) {
        host.addEventListener(type, (event) => event.stopPropagation());
    }
}

function injectDocumentCss() {
    if (document.getElementById(DOCUMENT_STYLE_ID)) {
        return;
    }
    const style = document.createElement("style");
    style.id = DOCUMENT_STYLE_ID;
    style.textContent = documentCss;
    document.head.append(style);
}

function createHost(player: HTMLElement): { host: HTMLElement; container: HTMLElement } {
    const host = document.createElement("div");
    host.id = HOST_ID;
    // Empty space lets clicks through to the video; only the overlay itself takes them.
    Object.assign(host.style, {
        position: "absolute",
        top: `${GAP}px`,
        left: `${GAP}px`,
        right: `${GAP}px`,
        zIndex: "60",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        pointerEvents: "none",
    });
    isolateEvents(host);

    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = shadowCss;
    const container = document.createElement("div");
    // The theme's colors only exist inside `.dark`, like in the app.
    // A column: the overlay at the bottom, the room below it (its position) under it.
    // Left-aligned: the overlay is narrower than the player, the video stays visible beside it.
    container.className = "dark flex h-full w-full flex-col items-start justify-end font-sans text-sm antialiased";
    shadow.append(style, container);
    player.append(host);
    return { host, container };
}

function removeOverlay() {
    // The player stays for the next video, so its observer would, too.
    mounted?.playerSize.disconnect();
    mounted?.root.unmount();
    mounted?.host.remove();
    mounted = null;
}

function unmount() {
    removeOverlay();
    removeRanges();
}

function mount() {
    const youtubeId = currentYouTubeId();
    const player = document.querySelector<HTMLElement>("#movie_player");
    if (mounted && (mounted.youtubeId !== youtubeId || mounted.host.parentElement !== player)) {
        unmount();
    }
    if (!youtubeId || !player || mounted) {
        return;
    }

    injectDocumentCss();
    const { host, container } = createHost(player);
    const root = createRoot(container);
    root.render(<OverlayApp key={youtubeId} youtubeId={youtubeId} />);
    const playerSize = new ResizeObserver(placeOverlay);
    playerSize.observe(player);
    mounted = { youtubeId, root, host, playerSize };
    placeOverlay();
}

// --- Start, end and the overlay toggle in YouTube's controls ------------------

/**
 * Right of the time ("20:30 / 25:25"), so YouTube's own play button, volume
 * and time stay together as usual. Without a time display (YouTube changed
 * its controls), at the end of the left controls.
 */
function placeControls(container: HTMLElement): boolean {
    const timeDisplay = document.querySelector("#movie_player .ytp-left-controls .ytp-time-display");
    if (timeDisplay) {
        timeDisplay.after(container);
        return true;
    }
    const leftControls = document.querySelector("#movie_player .ytp-left-controls");
    if (leftControls) {
        leftControls.append(container);
        return true;
    }
    return false;
}

let controls: { root: Root; container: HTMLElement } | null = null;

/** Puts the buttons into YouTube's controls, once per set of controls. */
function mountControls() {
    if (controls?.container.isConnected) {
        return;
    }
    controls?.root.unmount();
    controls = null;
    const container = document.createElement("span");
    container.id = CONTROLS_ID;
    // flex-shrink 0: YouTube shrinks the chapter title next to it instead of the buttons.
    // One pill for all three, like YouTube's right controls (.ytp-right-controls), with its
    // own variables: they belong together and stay readable on a white video. The margins
    // keep it off the time display and the chapter title ("Die Schlagzeilen").
    Object.assign(container.style, {
        display: "flex",
        flexShrink: "0",
        height: "var(--yt-delhi-pill-height, 48px)",
        marginTop: "var(--yt-delhi-pill-top-height, 12px)",
        marginLeft: "8px",
        marginRight: "8px",
        padding: "0 4px",
        borderRadius: "28px",
        background: "var(--yt-sys-color-baseline--overlay-background-medium-light, rgba(0, 0, 0, 0.3))",
        backdropFilter: "var(--yt-frosted-glass-backdrop-filter-override, blur(16px))",
        textShadow: "0 0 2px #000",
    });
    // A click here must not reach the player, which would pause the video.
    container.addEventListener("click", (event) => event.stopPropagation());
    if (!placeControls(container)) {
        return;
    }
    const root = createRoot(container);
    root.render(<ControlsApp />);
    controls = { root, container };
}

/**
 * YouTube changes videos without loading a page and sometimes rebuilds its
 * controls, so check now and then that the buttons and the overlay are in place.
 */
function check() {
    if (isCutOff()) {
        retire();
        return;
    }
    if (!currentYouTubeId()) {
        unmount();
        return;
    }
    mountControls();
    mount();
}

// --- After the extension was reloaded or updated ------------------------------

/**
 * Reloading the extension cuts this copy of the script off: its buttons would
 * still turn amber, but nothing reaches the background any more. The
 * background puts a fresh copy into the tab (background.ts), so this one steps aside.
 */
function isCutOff(): boolean {
    return chrome.runtime?.id === undefined;
}

function retire() {
    clearInterval(timer);
    document.removeEventListener("yt-navigate-finish", check);
    removeOverlay();
    controls?.root.unmount();
    controls?.container.remove();
    controls = null;
    // The timeline markers stay: the fresh copy draws into the same layer.
}

// A copy from before a reload may still have its parts in the page.
document.getElementById(HOST_ID)?.remove();
document.getElementById(CONTROLS_ID)?.remove();

document.addEventListener("yt-navigate-finish", check);
const timer = setInterval(check, 1000);
check();
