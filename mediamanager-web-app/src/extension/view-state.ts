// State shared by the content script's parts: the buttons in YouTube's
// controls and the overlay (a React tree of its own).

/** The "Start scene" and "End scene" buttons in the controls. */
export type SceneCommand = "start" | "end";

const commandListeners = new Set<(command: SceneCommand) => void>();

export function subscribeToCommands(listener: (command: SceneCommand) => void) {
    commandListeners.add(listener);
    return () => {
        commandListeners.delete(listener);
    };
}

export function sendCommand(command: SceneCommand) {
    commandListeners.forEach((listener) => listener(command));
}

const dataChangeListeners = new Set<() => void>();

/** Calls the listener when the server reported a change (ADR 0016); returns the unsubscribe function. */
export function subscribeToDataChanges(listener: () => void) {
    dataChangeListeners.add(listener);
    return () => {
        dataChangeListeners.delete(listener);
    };
}

export function announceDataChange() {
    dataChangeListeners.forEach((listener) => listener());
}

type View = {
    /** The overlay is open. */
    open: boolean;
    /** A scene waits for its end. */
    recording: boolean;
};

let view: View = { open: false, recording: false };
const viewListeners = new Set<() => void>();

export function getView(): View {
    return view;
}

export function subscribeToView(listener: () => void) {
    viewListeners.add(listener);
    return () => {
        viewListeners.delete(listener);
    };
}

export function updateView(changes: Partial<View>) {
    // A new object, so useSyncExternalStore sees the change.
    view = { ...view, ...changes };
    viewListeners.forEach((listener) => listener());
}
