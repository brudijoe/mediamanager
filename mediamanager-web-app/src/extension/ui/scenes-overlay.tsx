import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Blend, Send, Sparkles, Video as VideoIcon, X } from "lucide-react";
import { PendingLabel } from "@/components/common/pending-label";
import { AppLogo } from "@/components/layout/app-logo";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { findVideoArtistId } from "@/lib/channel-owner";
import { tagFields } from "@/lib/tag-groups";
import { videoPagePath } from "@/lib/video-page-path";
import type { Api } from "../lib/api";
import { errorText } from "../lib/error-text";
import { BOTTOM_LEFT, type OverlayPosition } from "../lib/overlay-position";
import { overlayQueryKeys } from "../lib/query-client";
import { endScene, removeScene, sceneProblem, startScene, updateScene, type Scene } from "../lib/scenes";
import { saveDetails, type EditedDetails } from "../lib/save-details";
import { addMissingMembers, sendPicture, sendScenes } from "../lib/send";
import type { DraftStore, VideoDraft } from "../lib/storage";
import type { Artist, HighlightInput, Keyword, Member, Video } from "../lib/types";
import type { SceneCommand } from "../view-state";
import { ArtistPicker } from "./artist-picker";
import { MoveHandle } from "./move-handle";
import { PanelToggle } from "./panel-toggle";
import type { Player } from "./player";
import type { Playback } from "./playback-buttons";
import { SavedHighlights } from "./saved-highlights";
import { SceneEditor } from "./scene-editor";
import { useOverlayDrag } from "./use-overlay-drag";
import { usePlaying, usePlayingTime } from "./use-playing";
import { VideoDetailsPanel, type DetailSection } from "./video-details-panel";

type ScenesOverlayProps = {
    youtubeId: string;
    api: Api;
    store: DraftStore;
    player: Player;
    /** Calls the listener for every click on "Start scene" or "End scene"; returns the unsubscribe function. */
    subscribeToCommands: (listener: (command: SceneCommand) => void) => () => void;
    /** The bookmark button in the player opens and closes the overlay. */
    open: boolean;
    onClose: () => void;
    /** A scene got its end: the overlay opens to fill it in. Starting one closes it (onClose). */
    onSceneEnded?: () => void;
    /** Tells the buttons in the controls that a scene waits for its end. */
    onRecordingChange?: (recording: boolean) => void;
    /** Mediamanager's address from the options page, for links to the video's page. */
    appUrl?: string;
    /** Where the user moved the overlay, as shares of the room in the player (see overlay-position.ts). */
    position?: OverlayPosition;
    /** The user moved the overlay by its header or grip; remembered for the next video. */
    onPositionChange?: (position: OverlayPosition) => void;
    /**
     * Solid all the time. Otherwise the overlay is see-through while the mouse
     * is elsewhere and nothing in it has the focus, so subtitles and the video
     * stay visible while watching.
     */
    solid?: boolean;
    onSolidChange?: (solid: boolean) => void;
};

/** A press here belongs to a control, not to moving the overlay by its header. */
function isOnControl(target: EventTarget): boolean {
    return target instanceof Element && target.closest("button, a, input, textarea, [role='radio']") !== null;
}

// See-through: a light tint and a shadow behind the text keep it readable on
// bright scenes, without a blur that would hide the subtitles. Solid again
// under the mouse and while typing (focus-visible: a clicked button, e.g.
// Play, keeps the focus but must not keep the overlay solid while watching).
const seeThroughClassName = cn(
    "border-transparent bg-background/30 shadow-none",
    "not-hover:not-has-focus-visible:text-shadow-md not-hover:not-has-focus-visible:text-shadow-background",
    // No gray behind what is open or edited (bg-muted/50): behind a whole edited highlight
    // it hid too much of the video.
    "not-hover:not-has-focus-visible:[--muted:transparent]",
    // The dark shadow keeps light text readable over the video, but blurs dark text on a
    // filled surface: a chosen rating or chip, and the main button.
    "[&_[data-checked]]:text-shadow-none [&_[aria-pressed=true]]:text-shadow-none [&_.bg-primary]:text-shadow-none",
    "hover:border-border hover:bg-background/95 hover:shadow-lg",
    "has-focus-visible:border-border has-focus-visible:bg-background/95 has-focus-visible:shadow-lg",
);

/** The panels above the scenes; only one is open at a time. */
type Panel = "details" | "highlights";

type Loaded = {
    /** Null when the video is not in Mediamanager yet. */
    video: Video | null;
    artists: Artist[];
    keywords: Keyword[];
};

const UNKNOWN_ERROR = "Something went wrong.";

function sendLabel(count: number): string {
    if (count === 1) {
        return "Send 1 scene";
    }
    return `Send ${count} scenes`;
}

/** Applies a change to the draft's scenes, for setDraft. */
function withScenes(change: (scenes: Scene[]) => Scene[]) {
    return (current: VideoDraft | null): VideoDraft => ({
        scenes: change(current?.scenes ?? []),
        memberIds: current?.memberIds ?? null,
    });
}

/**
 * All members of the video's artist, then the members in the video from other
 * artists (a collaboration). Not only those in the video: a highlight often
 * names a member the user has not added to the video yet; sending or saving it
 * adds her (see addMissingMembers).
 */
function membersForHighlights(artists: Artist[], artistId: number | null, memberIds: number[]): Member[] {
    const offered = new Map<number, Member>();
    for (const member of artists.find((artist) => artist.id === artistId)?.members ?? []) {
        offered.set(member.id, member);
    }
    // A member can be in several artists; the map keeps her once.
    for (const member of artists.flatMap((artist) => artist.members)) {
        if (memberIds.includes(member.id)) {
            offered.set(member.id, member);
        }
    }
    return [...offered.values()];
}

/** The members in the video: chosen in the overlay, else the ones Mediamanager already has. */
function videoMemberIds(draft: VideoDraft | null, video: Video | null): number[] | null {
    if (draft?.memberIds) {
        return draft.memberIds;
    }
    if (video && video.members.length > 0) {
        return video.members.map((member) => member.id);
    }
    return null;
}

/**
 * Marks scenes and sends them as highlights. It stays mounted while closed, so
 * the buttons in the controls and the timeline keep working.
 */
export function ScenesOverlay({
    youtubeId, api, store, player, subscribeToCommands, open, onClose, onSceneEnded, onRecordingChange, appUrl,
    position = BOTTOM_LEFT, onPositionChange, solid = false, onSolidChange,
}: ScenesOverlayProps) {
    const sectionRef = useRef<HTMLElement>(null);
    const spacerRef = useRef<HTMLDivElement>(null);
    const artistField = useRef<HTMLDivElement>(null);
    // Where the overlay is while the user drags it; null otherwise.
    const [dragPosition, setDragPosition] = useState<OverlayPosition | null>(null);
    // Null until the stored draft is read, so an empty one does not overwrite it.
    const [draft, setDraft] = useState<VideoDraft | null>(null);
    const [chosenArtistId, setChosenArtistId] = useState<number | null>(null);
    // Undefined until the user opens or closes a panel; see shownPanel.
    // With no panel open only the header shows, so the video stays in view.
    const [panel, setPanel] = useState<Panel | null | undefined>(undefined);
    // The detail open in the "Video" panel; the members start open, because the scenes need them.
    const [detailSection, setDetailSection] = useState<DetailSection | null>("members");
    // The row (highlight or scene) the user last played; only it shows "Pause" and where the video stands.
    const [currentKey, setCurrentKey] = useState<string | null>(null);
    const playing = usePlaying(player);
    const playingTime = usePlayingTime(player, currentKey !== null);

    /** Controls the video for one row, from its start to its end. */
    function playbackFor(key: string, start: number, end: number | null): Playback {
        // A jump out of the part (e.g. on YouTube's timeline) ends it as the current one.
        const insidePart = playingTime >= start && (end === null || playingTime <= end);
        const isCurrent = currentKey === key && insidePart;
        let position: number | null = null;
        if (isCurrent) {
            position = playingTime;
        }
        return {
            playing: isCurrent && playing,
            position,
            play: () => {
                setCurrentKey(key);
                const now = player.currentTime();
                // Plays on where it was paused; also then it stops at the end.
                if (isCurrent && (end === null || now < end)) {
                    player.resumeRange(end);
                    return;
                }
                player.playRange(start, end);
            },
            pause: () => player.pause(),
            replay: () => {
                setCurrentKey(key);
                player.playRange(start, end);
            },
        };
    }

    const queryClient = useQueryClient();
    const videoKey = overlayQueryKeys.video(youtubeId);
    const videoQuery = useQuery({ queryKey: videoKey, queryFn: () => api.findVideo(youtubeId) });
    const artistsQuery = useQuery({ queryKey: overlayQueryKeys.artists, queryFn: api.getArtists });
    const keywordsQuery = useQuery({ queryKey: overlayQueryKeys.keywords, queryFn: api.getKeywords });
    const dataQueries = [videoQuery, artistsQuery, keywordsQuery];

    // Shown once all three arrived; a failed reload keeps what was loaded before.
    let loaded: Loaded | null = null;
    if (videoQuery.data !== undefined && artistsQuery.data !== undefined && keywordsQuery.data !== undefined) {
        loaded = { video: videoQuery.data, artists: artistsQuery.data, keywords: keywordsQuery.data };
    }
    const failedQuery = dataQueries.find((query) => query.error);
    let loadError: string | null = null;
    if (failedQuery) {
        loadError = errorText(failedQuery.error, UNKNOWN_ERROR);
    }

    /** Shows a video saved here at once; the reload after the server's message confirms it. */
    function showVideo(video: Video | null) {
        queryClient.setQueryData(videoKey, video);
    }

    useEffect(() => {
        let active = true;
        void store.load(youtubeId).then((stored) => {
            if (active) {
                // A scene marked before the stored draft arrived must not be lost.
                setDraft((current) => ({
                    scenes: [...stored.scenes, ...(current?.scenes ?? [])],
                    memberIds: current?.memberIds ?? stored.memberIds,
                }));
            }
        });
        return () => {
            active = false;
        };
    }, [store, youtubeId]);

    useEffect(() => {
        if (draft !== null) {
            void store.save(youtubeId, draft);
        }
    }, [store, youtubeId, draft]);

    const scenes = draft?.scenes ?? [];
    const openScene = scenes.find((scene) => scene.end === null);

    useEffect(() => {
        return subscribeToCommands((command) => {
            // Read the time now: the update runs later, when the video has moved on.
            const seconds = player.currentTime();
            if (command === "start") {
                // Taken now, like the time: the scene's picture (ADR 0027).
                const frame = player.captureFrame();
                setDraft(withScenes((current) => startScene(current, seconds, frame)));
                // The user watches the scene now (ending the last one paused
                // the video); the overlay would hide it.
                player.play();
                onClose();
                return;
            }
            if (!openScene || Math.floor(seconds) <= openScene.start) {
                return;
            }
            // The video stops while the user fills in the scene.
            player.pause();
            setDraft(withScenes((current) => endScene(current, seconds)));
            // The scene is ready to be filled in, so show it.
            setPanel("highlights");
            onSceneEnded?.();
        });
    }, [subscribeToCommands, player, openScene, onClose, onSceneEnded]);

    const recording = openScene !== undefined;
    useEffect(() => {
        onRecordingChange?.(recording);
    }, [onRecordingChange, recording]);

    const video = videoQuery.data ?? null;

    useEffect(() => {
        const savedHighlights = video?.highlights ?? [];
        player.showRanges([
            ...savedHighlights.map((highlight) => ({ start: highlight.positionSeconds, end: highlight.endSeconds, saved: true })),
            ...(draft?.scenes ?? []).map((scene) => ({ start: scene.start, end: scene.end, saved: false })),
        ]);
    }, [player, video, draft]);

    // Known from the channel, too, before an artist is saved with the video.
    const knownArtistId = video && findVideoArtistId(loaded?.artists ?? [], video);
    const artistId = knownArtistId ?? chosenArtistId;
    const chosenMemberIds = videoMemberIds(draft, video) ?? [];
    const highlightMembers = membersForHighlights(loaded?.artists ?? [], artistId, chosenMemberIds);
    // The same choices as in the app: topics and moments for Entertainment, keywords with an artist.
    const belonging = { hasArtist: artistId !== null, inEntertainment: Boolean(video && video.entertainmentChannelId !== null) };
    const tags = loaded?.keywords ?? [];

    function videoTagFields(selected: string[], highlightTags: string[]) {
        return tagFields({ item: "video", belonging, tags, selected, highlightTags });
    }

    function highlightTagFields(selected: string[]) {
        return tagFields({ item: "highlight", belonging, tags, selected });
    }
    let videoPageUrl: string | null = null;
    const videoPage = video && videoPagePath(video);
    if (appUrl && videoPage) {
        videoPageUrl = `${appUrl}${videoPage}`;
    }
    const readyCount = scenes.filter((scene) => sceneProblem(scene) === null).length;
    const savedHighlights = video?.highlights ?? [];

    // Until the user decides, scenes that wait to be sent are shown; else only
    // the header, so the overlay takes as little of the video as possible.
    let shownPanel = panel;
    if (shownPanel === undefined) {
        shownPanel = scenes.length > 0 ? "highlights" : null;
    }

    const showsArtistPicker = loaded !== null && knownArtistId === null;

    function togglePanel(name: Panel) {
        setPanel(shownPanel === name ? null : name);
    }

    function changeVideoMembers(memberIds: number[]) {
        // Keep the panel open while the user picks, also after the first member.
        setPanel("details");
        setDraft((current) => ({ scenes: current?.scenes ?? [], memberIds }));
    }

    async function saveVideoDetails(details: EditedDetails) {
        const saved = await saveDetails({ api, youtubeId, video, details, currentSeconds: player.currentTime() });
        showVideo(saved);
        // The chosen members are on the video now, so Mediamanager's list takes over.
        setDraft((current) => ({ scenes: current?.scenes ?? [], memberIds: null }));
    }

    function tryAgain() {
        for (const query of dataQueries) {
            void query.refetch();
        }
    }

    async function saveHighlight(highlightId: number, highlight: HighlightInput, image: string | null) {
        if (!video) {
            return;
        }
        // The highlight may name a member who is not in the video yet; the backend only accepts those in it.
        await addMissingMembers(api, video, artistId, highlight.memberIds);
        await api.updateHighlight(video.id, highlightId, highlight);
        if (image) {
            await sendPicture(api, video.id, highlightId, image);
        }
        // The new times and title show at once; the reload confirms them.
        showVideo(await api.findVideo(youtubeId));
    }

    async function deleteHighlight(highlightId: number) {
        if (!video) {
            return;
        }
        await api.deleteHighlight(video.id, highlightId);
        // The header's count and the timeline follow at once; the app hears it from the server.
        // From the cache as it is now: a reload may have come in while deleting.
        queryClient.setQueryData<Video | null>(videoKey, (current) => {
            if (!current) {
                return current;
            }
            return { ...current, highlights: current.highlights.filter((highlight) => highlight.id !== highlightId) };
        });
    }

    const sendMutation = useMutation({
        mutationFn: () => sendScenes({
            api,
            youtubeId,
            video,
            artistId,
            videoMemberIds: chosenMemberIds,
            scenes,
            currentSeconds: player.currentTime(),
            framesBlocked: player.framesBlocked(),
        }),
        onSuccess: (result) => {
            showVideo(result.video);
            // The chosen members are on the video now, so Mediamanager's list takes over.
            setDraft({ scenes: result.scenes, memberIds: null });
        },
    });
    let sendError: string | null = null;
    if (sendMutation.error) {
        sendError = errorText(sendMutation.error, UNKNOWN_ERROR);
    }

    function measureRoom() {
        const area = sectionRef.current?.parentElement;
        return {
            areaWidth: area?.clientWidth ?? 0,
            areaHeight: area?.clientHeight ?? 0,
            overlayWidth: sectionRef.current?.offsetWidth ?? 0,
            overlayHeight: sectionRef.current?.offsetHeight ?? 0,
        };
    }

    /** The position as shown: the spacer below shrinks when an opened panel needs the room. */
    function currentPosition(): OverlayPosition {
        const shown = dragPosition ?? position;
        const { areaHeight } = measureRoom();
        if (areaHeight <= 0 || !spacerRef.current) {
            return shown;
        }
        return { x: shown.x, y: spacerRef.current.offsetHeight / areaHeight };
    }

    const moveOptions = {
        currentPosition,
        measureRoom,
        onMove: setDragPosition,
        onMoveEnd: (next: OverlayPosition) => {
            setDragPosition(null);
            onPositionChange?.(next);
        },
    };
    const headerDrag = useOverlayDrag(moveOptions);
    const shown = dragPosition ?? position;

    if (!open) {
        return null;
    }

    return (
        <>
            <section
                ref={sectionRef}
                aria-label="Mediamanager"
                className={cn(
                    "pointer-events-auto flex max-h-full w-full max-w-156 shrink-0 flex-col overflow-hidden rounded-xl border bg-background/95 text-foreground shadow-lg transition-[background-color,border-color,box-shadow]",
                    !solid && seeThroughClassName,
                )}
                // Left by its share of the free width: left x·100% of the room, back x·100% of
                // its own width, so it never leaves the player on the right.
                style={{ position: "relative", left: `${shown.x * 100}%`, translate: `${shown.x * -100}% 0` }}
                onKeyDown={(event) => {
                    if (event.key === "Escape") {
                        onClose();
                    }
                }}
            >
                {/* Three columns: logo and status left, the panel buttons in the middle, grip, solid
                    background and close right. The outer two share the rest equally, so the middle
                    stays centered and the header looks balanced. The left one never gets narrower than
                    its content (max-content), so the badge of a new video is not cut off where the font
                    is wider (Linux): then the middle moves right by those few pixels instead. */}
                {/* Grabbed anywhere but on its buttons, like a window's title bar: the overlay is moved often. */}
                <header
                    className={cn("grid touch-none grid-cols-[minmax(max-content,1fr)_auto_minmax(0,1fr)] items-center gap-1 px-3 py-1.5 select-none", (shownPanel || loadError) && "border-b")}
                    style={headerDrag.style}
                    onPointerDown={(event) => {
                        if (!isOnControl(event.target)) {
                            headerDrag.onPointerDown(event);
                        }
                    }}
                    onPointerMove={headerDrag.onPointerMove}
                    onPointerUp={headerDrag.onPointerUp}
                    onPointerCancel={headerDrag.onPointerCancel}
                    onDoubleClick={(event) => {
                        if (!isOnControl(event.target)) {
                            moveOptions.onMoveEnd(BOTTOM_LEFT);
                        }
                    }}
                >
                    <div className="flex min-w-0 items-center gap-2">
                        <AppLogo className="size-6 shrink-0" />
                        {/* "MM" leaves room for the badge; screen readers hear the full name. */}
                        <h2 className="shrink-0 text-lg font-semibold">
                            <span aria-hidden="true">MM</span>
                            <span className="sr-only">Mediamanager</span>
                        </h2>
                        <div className="min-w-0 flex-1">
                            <VideoStatus loaded={loaded} />
                        </div>
                    </div>
                    {/* Close together, like one control: the badge of a new video needs the room on the left. */}
                    <div className="flex items-center gap-1">
                        {loaded && (
                            <>
                                <PanelToggle
                                    title="Video"
                                    // The same camera as "Videos" in the app's header.
                                    icon={<VideoIcon data-icon="inline-start" />}
                                    open={shownPanel === "details"}
                                    onClick={() => togglePanel("details")}
                                />
                                <PanelToggle
                                    title="Highlights"
                                    // The star of highlights in the app; uncolored, so the overlay over the video stays calm.
                                    icon={<Sparkles data-icon="inline-start" />}
                                    count={loaded.video?.highlights.length ?? 0}
                                    open={shownPanel === "highlights"}
                                    onClick={() => togglePanel("highlights")}
                                />
                            </>
                        )}
                    </div>
                    {/* Moved right by the room around an icon in its button, so the close icon ends where the content below does. */}
                    <div className="-mr-1.5 flex items-center justify-end gap-2">
                        <MoveHandle {...moveOptions} />
                        <Button
                            type="button"
                            size="icon-sm"
                            // Ghost buttons show no pressed state, so a filled one marks "on".
                            variant={solid ? "secondary" : "ghost"}
                            aria-label="Solid background"
                            aria-pressed={solid}
                            onClick={() => onSolidChange?.(!solid)}
                        >
                            <Blend />
                        </Button>
                        <Button type="button" size="icon-sm" variant="ghost" aria-label="Close Mediamanager" onClick={onClose}>
                            <X />
                        </Button>
                    </div>
                </header>

                {loadError && (
                    <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                        <FieldError>{loadError}</FieldError>
                        <Button type="button" size="sm" variant="outline" onClick={tryAgain}>Try again</Button>
                    </div>
                )}

                {loaded && (
                    // Hidden instead of removed, so closing the panel keeps what the user typed.
                    <div hidden={shownPanel !== "details"} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-1.5">
                        {showsArtistPicker && (
                            <div ref={artistField}>
                                <ArtistPicker artists={loaded.artists} artistId={chosenArtistId} onChange={setChosenArtistId} />
                            </div>
                        )}
                        <VideoDetailsPanel
                            // A change saved elsewhere (or here) starts the form from the saved details.
                            key={video?.updatedAt ?? "new"}
                            video={video}
                            artists={loaded.artists}
                            artistId={artistId}
                            artistField={artistField}
                            tagFieldsFor={videoTagFields}
                            memberIds={chosenMemberIds}
                            onMemberIdsChange={changeVideoMembers}
                            videoPageUrl={videoPageUrl}
                            onSave={saveVideoDetails}
                            openSection={detailSection}
                            onOpenSectionChange={setDetailSection}
                        />
                    </div>
                )}

                {shownPanel === "highlights" && (
                    <>
                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-1.5">
                        {savedHighlights.length === 0 && scenes.length === 0 && (
                            <p className="px-1.5 text-sm text-muted-foreground">No highlights yet. Mark one with &quot;Start scene&quot; next to play.</p>
                        )}
                        {savedHighlights.length > 0 && (
                            // No frame of their own: the panel already sets them apart, and a border cost room.
                            <SavedHighlights
                                highlights={savedHighlights}
                                playbackFor={(highlightId, start, end) => playbackFor(`highlight-${highlightId}`, start, end)}
                                members={highlightMembers}
                                tagFieldsFor={highlightTagFields}
                                currentTime={() => player.currentTime()}
                                durationSeconds={player.duration()}
                                // The client's own function, the same on every render, so the picture loads once.
                                loadImage={api.getImage}
                                captureFrame={() => player.captureFrame()}
                                framesBlocked={player.framesBlocked()}
                                onSave={saveHighlight}
                                onDelete={deleteHighlight}
                            />
                        )}
                        {scenes.length > 0 && (
                            <ol className="space-y-3">
                                {scenes.map((scene) => (
                                    <SceneEditor
                                        key={scene.id}
                                        scene={scene}
                                        members={highlightMembers}
                                        tagFieldsFor={highlightTagFields}
                                        onChange={(changes) => setDraft(withScenes((current) => updateScene(current, scene.id, changes)))}
                                        onRemove={() => setDraft(withScenes((current) => removeScene(current, scene.id)))}
                                        playback={playbackFor(`scene-${scene.id}`, scene.start, scene.end)}
                                        currentTime={() => player.currentTime()}
                                        durationSeconds={player.duration()}
                                        captureFrame={() => player.captureFrame()}
                                        framesBlocked={player.framesBlocked()}
                                    />
                                ))}
                            </ol>
                        )}
                        <FieldError>{sendError}</FieldError>
                    </div>

                    {/* Only with scenes to send: a new video needs no empty row at the bottom. */}
                    {scenes.length > 0 && (
                        <footer className="flex justify-end border-t px-3 py-1.5">
                            <Button
                                type="button"
                                disabled={!loaded || readyCount === 0 || sendMutation.isPending}
                                onClick={() => sendMutation.mutate()}
                            >
                                <Send data-icon="inline-start" />
                                <PendingLabel pending={sendMutation.isPending} label={sendLabel(readyCount)} pendingLabel="Sending…" />
                            </Button>
                        </footer>
                    )}
                    </>
                )}
            </section>
            {/* Empty room below the overlay, as high as the user moved it up. It
                shrinks first when an opened panel needs the room, so the overlay
                then moves up by itself and never leaves the player. */}
            <div ref={spacerRef} aria-hidden="true" className="min-h-0 shrink" style={{ flexBasis: `${shown.y * 100}%` }} />
        </>
    );
}

/** Shows only that the video is not in Mediamanager yet. */
function VideoStatus({ loaded }: { loaded: Loaded | null }) {
    if (!loaded) {
        return null;
    }
    const video = loaded.video;
    if (!video) {
        // Amber like a warning: the user still has to add the video (.claude/rules/design.md, status colors).
        return (
            <Badge variant="secondary" className="max-w-full bg-warning/10 text-warning">
                <span className="truncate">Not saved yet</span>
            </Badge>
        );
    }
    // A saved video shows nothing here: its status is set in the "Video" panel,
    // and a line that only changed after saving was confusing.
    return null;
}
