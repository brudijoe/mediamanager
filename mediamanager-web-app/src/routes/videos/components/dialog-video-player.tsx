import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    loadYouTubeIframeApi,
    YOUTUBE_PLAYER_STATE,
    type YouTubePlayer,
} from "@/lib/youtube-iframe-api";
import { youtubeUrlAtTimestamp } from "@/lib/youtube-timestamp";

// Saving every 15 seconds loses at most a few seconds if the browser crashes.
const SAVE_INTERVAL_MS = 15_000;

type PlayerOptions = {
    videoId: string;
    startSeconds: number;
    onSavePosition: (seconds: number) => void;
    onEnded: () => void;
};

function useYouTubePlayer(container: HTMLDivElement | null, options: PlayerOptions) {
    const [error, setError] = useState<string | null>(null);
    const playerRef = useRef<YouTubePlayer | null>(null);
    // The player is created once, so its event handlers read the latest callbacks from here.
    const optionsRef = useRef(options);
    useEffect(() => {
        optionsRef.current = options;
    });

    const { videoId } = options;

    useEffect(() => {
        if (!container) return;

        let cancelled = false;
        // Before playback starts (or when the video fails), YouTube reports 0 seconds.
        // Saving that would overwrite the real position, so only save after the video played.
        let hasPlayed = false;
        let saveTimer: number | undefined;
        let lastSavedSeconds = optionsRef.current.startSeconds;

        function savePosition() {
            const player = playerRef.current;
            if (!player || !hasPlayed) return;

            const seconds = Math.floor(player.getCurrentTime());
            // Pausing twice at the same spot should not send the same request again.
            if (seconds === lastSavedSeconds) return;

            lastSavedSeconds = seconds;
            optionsRef.current.onSavePosition(seconds);
        }

        function stopSaveTimer() {
            window.clearInterval(saveTimer);
            saveTimer = undefined;
        }

        function handleStateChange(state: number) {
            if (state === YOUTUBE_PLAYER_STATE.PLAYING) {
                hasPlayed = true;
                if (saveTimer === undefined) {
                    saveTimer = window.setInterval(savePosition, SAVE_INTERVAL_MS);
                }
                return;
            }

            stopSaveTimer();
            if (state === YOUTUBE_PLAYER_STATE.PAUSED) {
                savePosition();
            }
            if (state === YOUTUBE_PLAYER_STATE.ENDED) {
                savePosition();
                optionsRef.current.onEnded();
            }
        }

        loadYouTubeIframeApi()
            .then((api) => {
                if (cancelled) return;

                // YouTube replaces this element with its iframe. Giving it a separate child
                // keeps the element React rendered untouched.
                const host = document.createElement("div");
                container.appendChild(host);

                const player = new api.Player(host, {
                    videoId,
                    width: "100%",
                    height: "100%",
                    playerVars: {
                        autoplay: 1,
                        start: optionsRef.current.startSeconds,
                        // Only suggest videos from the same channel at the end.
                        rel: 0,
                    },
                    events: {
                        // getCurrentTime only works after onReady, so the player is shared from here.
                        onReady: () => {
                            playerRef.current = player;
                        },
                        onStateChange: (event) => handleStateChange(event.data),
                        onError: () => setError("This video cannot be played here. Open it on YouTube instead."),
                    },
                });
            })
            .catch(() => {
                if (!cancelled) setError("The YouTube player could not be loaded.");
            });

        return () => {
            cancelled = true;
            stopSaveTimer();
            // Closing the dialog is the most common way to stop watching, so save here too.
            savePosition();
            playerRef.current?.destroy();
            playerRef.current = null;
            container.replaceChildren();
        };
    }, [container, videoId]);

    function getCurrentSeconds() {
        const player = playerRef.current;
        if (!player) return null;
        return Math.floor(player.getCurrentTime());
    }

    return { error, getCurrentSeconds };
}

export function DialogVideoPlayer({
    url,
    videoId,
    title,
    positionSeconds,
    saveError,
    onOpenChange,
    onSavePosition,
    onEnded,
}: {
    url: string;
    videoId: string;
    title: string;
    positionSeconds: number | null;
    saveError: string | null;
    onOpenChange: (open: boolean) => void;
    onSavePosition: (seconds: number) => void;
    onEnded: () => void;
}) {
    const [container, setContainer] = useState<HTMLDivElement | null>(null);
    const { error, getCurrentSeconds } = useYouTubePlayer(container, {
        videoId,
        startSeconds: positionSeconds ?? 0,
        onSavePosition,
        onEnded,
    });

    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle className="line-clamp-2 pr-8 [overflow-wrap:anywhere]">{title}</DialogTitle>
                </DialogHeader>
                <div
                    ref={setContainer}
                    data-testid="video-player"
                    className="aspect-video w-full overflow-hidden rounded-lg bg-muted"
                />
                {error && (
                    <p role="alert" className="text-sm text-destructive">{error}</p>
                )}
                {saveError && (
                    <p role="alert" className="text-sm text-destructive">{saveError}</p>
                )}
                <DialogFooter>
                    <a
                        className={buttonVariants({ variant: "outline" })}
                        href={youtubeUrlAtTimestamp(url, positionSeconds ?? 0)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(event) => {
                            // The saved position can be up to 15 seconds old, so use the live one.
                            const currentSeconds = getCurrentSeconds();
                            if (currentSeconds !== null) {
                                event.currentTarget.href = youtubeUrlAtTimestamp(url, currentSeconds);
                            }
                            onOpenChange(false);
                        }}
                    >
                        <ExternalLink className="size-4" />
                        Open on YouTube
                    </a>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
