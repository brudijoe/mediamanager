import { useEffect, useState, useSyncExternalStore } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createApi, messageTransport } from "./lib/api";
import { createOverlayQueryClient, reloadOverlayData } from "./lib/query-client";
import { loadBaseUrl, loadOverlayPosition, loadOverlaySolid, saveOverlayPosition, saveOverlaySolid } from "./lib/settings";
import { chromeDraftStore } from "./lib/storage";
import { BOTTOM_LEFT, type OverlayPosition } from "./lib/overlay-position";
import { ControlButtons } from "./ui/control-buttons";
import { ScenesOverlay } from "./ui/scenes-overlay";
import { getView, sendCommand, subscribeToCommands, subscribeToDataChanges, subscribeToView, updateView } from "./view-state";
import { youtubePlayer } from "./youtube-player";

const api = createApi(messageTransport);
const queryClient = createOverlayQueryClient();

// Also while no overlay is shown, so the next video does not show old artists or keywords.
subscribeToDataChanges(() => void reloadOverlayData(queryClient));

function close() {
    updateView({ open: false });
}

function openOverlay() {
    updateView({ open: true });
}

function setRecording(recording: boolean) {
    updateView({ recording });
}

/** The overlay with the real Chrome and YouTube parts plugged in. */
export function OverlayApp({ youtubeId }: { youtubeId: string }) {
    const { open } = useSyncExternalStore(subscribeToView, getView);
    // For the link to the video's page in Mediamanager.
    const [appUrl, setAppUrl] = useState<string | undefined>(undefined);
    // Where the user moved the overlay to, the same for every video.
    const [position, setPosition] = useState<OverlayPosition>(BOTTOM_LEFT);
    // See-through unless under the mouse, or solid all the time; the same for every video.
    const [solid, setSolid] = useState(false);
    useEffect(() => {
        void loadBaseUrl().then(setAppUrl);
        void loadOverlayPosition().then(setPosition);
        void loadOverlaySolid().then(setSolid);
    }, []);

    function changeSolid(next: boolean) {
        setSolid(next);
        void saveOverlaySolid(next);
    }

    function changePosition(next: OverlayPosition) {
        setPosition(next);
        void saveOverlayPosition(next);
    }
    return (
        <QueryClientProvider client={queryClient}>
            <ScenesOverlay
                youtubeId={youtubeId}
                api={api}
                store={chromeDraftStore}
                player={youtubePlayer}
                subscribeToCommands={subscribeToCommands}
                open={open}
                onClose={close}
                onSceneEnded={openOverlay}
                onRecordingChange={setRecording}
                appUrl={appUrl}
                position={position}
                onPositionChange={changePosition}
                solid={solid}
                onSolidChange={changeSolid}
            />
        </QueryClientProvider>
    );
}

/** The buttons in YouTube's controls; a React tree of their own, outside the overlay. */
export function ControlsApp() {
    const { open, recording } = useSyncExternalStore(subscribeToView, getView);
    return (
        <ControlButtons
            open={open}
            recording={recording}
            onStart={() => sendCommand("start")}
            onEnd={() => sendCommand("end")}
            onToggle={() => updateView({ open: !open })}
        />
    );
}
