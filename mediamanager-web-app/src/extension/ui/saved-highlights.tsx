import { useState } from "react";
import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import { Info, Trash2 } from "lucide-react";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { PendingLabel } from "@/components/common/pending-label";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { formatHighlightTime, highlightTitle } from "@/routes/artists/components/videos/highlight-label";
import { overlayQueryKeys } from "../lib/query-client";
import { sceneProblem, toHighlightInput, type Scene } from "../lib/scenes";
import type { HighlightInput, Member, Video } from "../lib/types";
import { PlaybackButtons, PlaybackProgress, type Playback } from "./playback-buttons";
import { SceneDetailFields, SceneTimes, type SavedPicture, type TagFieldsFor } from "./scene-fields";

type Highlight = Video["highlights"][number];

type SavedHighlightsProps = {
    highlights: Video["highlights"];
    /** The members a highlight can name: all of the artist's and the others in the video. */
    members: Member[];
    tagFieldsFor: TagFieldsFor;
    /**
     * Controls the video for one highlight, from its start to its end. While it is
     * edited, the times being edited, so a changed start or end can be tried at once.
     */
    playbackFor: (highlightId: number, start: number, end: number | null) => Playback;
    /** Where the video is now, for the "set to current time" buttons while editing. */
    currentTime: () => number;
    /** The video's length, so a typed time stays within it; null while unknown. */
    durationSeconds: number | null;
    /** A saved picture as a `data:` URL, to show it while editing; throws when it cannot be loaded. */
    loadImage: (imageFile: string) => Promise<string>;
    /** The frame shown now, for "Replace thumbnail" while editing. */
    captureFrame: () => string | null;
    /** No frame of this video can be taken (DRM, ADR 0028). */
    framesBlocked: boolean;
    /**
     * Saves the changed highlight in Mediamanager, with a new picture when one was
     * taken; throws with the reason when it fails.
     */
    onSave: (highlightId: number, highlight: HighlightInput, image: string | null) => Promise<void>;
    /** Deletes the highlight in Mediamanager; throws with the reason when it fails. */
    onDelete: (highlightId: number) => Promise<void>;
};

/** The video's highlights in Mediamanager, in the order they play. */
export function SavedHighlights({ highlights, ...rowProps }: SavedHighlightsProps) {
    const sorted = [...highlights].sort((a, b) => a.positionSeconds - b.positionSeconds);
    return (
        <ul className="space-y-1">
            {sorted.map((highlight) => (
                <SavedHighlightRow key={highlight.id} highlight={highlight} {...rowProps} />
            ))}
        </ul>
    );
}

type SavedHighlightRowProps = Omit<SavedHighlightsProps, "highlights"> & { highlight: Highlight };

function errorText(error: unknown, fallback: string): string {
    if (error instanceof Error) {
        return error.message;
    }
    return fallback;
}

/** The highlight in the shape of a scene, so it is edited with the same fields. */
function toScene(highlight: Highlight): Scene {
    return {
        id: String(highlight.id),
        start: highlight.positionSeconds,
        end: highlight.endSeconds,
        description: highlight.description ?? "",
        rating: highlight.rating,
        memberIds: highlight.members.map((member) => member.id),
        keywords: highlight.keywords,
        // Only a newly taken frame; the saved picture stays on the server.
        image: null,
    };
}

/**
 * Time and title, with restart, play/pause, edit and delete at the right like a scene.
 * The overlay cannot open a dialog (see CLAUDE.md), so editing and deleting
 * happen in the row.
 */
function SavedHighlightRow({ highlight, members, tagFieldsFor, playbackFor, currentTime, durationSeconds, loadImage, captureFrame, framesBlocked, onSave, onDelete }: SavedHighlightRowProps) {
    const playback = playbackFor(highlight.id, highlight.positionSeconds, highlight.endSeconds);
    const [confirming, setConfirming] = useState(false);
    // On success the row goes away: the overlay drops the highlight from its list.
    const deletion = useMutation({ mutationFn: () => onDelete(highlight.id) });
    const deleting = deletion.isPending;
    let error: string | null = null;
    if (deletion.error) {
        error = errorText(deletion.error, "Could not delete the highlight.");
    }
    // The highlight being edited, null while it is only shown.
    const [editing, setEditing] = useState<Scene | null>(null);
    const time = formatHighlightTime(highlight);

    if (editing) {
        return (
            <HighlightEditor
                scene={editing}
                savedDescription={highlight.description?.trim() ?? ""}
                imageFile={highlight.imageFile}
                loadImage={loadImage}
                members={members}
                tagFieldsFor={tagFieldsFor}
                playback={playbackFor(highlight.id, editing.start, editing.end)}
                currentTime={currentTime}
                durationSeconds={durationSeconds}
                captureFrame={captureFrame}
                framesBlocked={framesBlocked}
                onChange={setEditing}
                onCancel={() => setEditing(null)}
                onSave={async () => {
                    await onSave(highlight.id, toHighlightInput(editing), editing.image);
                    setEditing(null);
                }}
            />
        );
    }

    let actions = (
        // Moved right by the room around an icon in its button, so the trash icon is as far from
        // the edge as the time on the left.
        <div className="-mr-1.5 flex gap-1">
            <PlaybackButtons name={time} playback={playback} />
            {/* No tooltip: the extension explains itself (the shared button brings one). */}
            <EditIconButton thing="highlight" label={`Edit highlight ${time}`} title={undefined} onClick={() => setEditing(toScene(highlight))} />
            <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className={destructiveGhostClassName}
                aria-label={`Delete highlight ${time}`}
                onClick={() => setConfirming(true)}
            >
                <Trash2 />
            </Button>
        </div>
    );
    if (confirming) {
        actions = (
            <>
                <Button type="button" size="sm" variant="outline" disabled={deleting} onClick={() => setConfirming(false)}>
                    Cancel
                </Button>
                <Button type="button" size="sm" variant="destructive" disabled={deleting} onClick={() => deletion.mutate()}>
                    <PendingLabel pending={deleting} label="Delete highlight" pendingLabel="Deleting…" />
                </Button>
            </>
        );
    }

    return (
        <li className="space-y-1 rounded-md px-1.5 py-1 hover:bg-muted/50">
            <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-sm tabular-nums">{time}</span>
                <PlaybackProgress playback={playback} end={highlight.endSeconds} />
                <span className="min-w-0 flex-1 text-sm break-words">{highlightTitle(highlight)}</span>
                <div className="flex shrink-0 gap-1">{actions}</div>
            </div>
            <FieldError>{error}</FieldError>
        </li>
    );
}

type HighlightEditorProps = {
    scene: Scene;
    savedDescription: string;
    /** The saved picture, shown until a new frame is taken; null without one. */
    imageFile: string | null;
    loadImage: (imageFile: string) => Promise<string>;
    members: Member[];
    tagFieldsFor: TagFieldsFor;
    /** Plays the times being edited. */
    playback: Playback;
    currentTime: () => number;
    durationSeconds: number | null;
    captureFrame: () => string | null;
    framesBlocked: boolean;
    onChange: (scene: Scene) => void;
    onCancel: () => void;
    /** Throws with the reason when saving fails. */
    onSave: () => Promise<void>;
};

/** Loads the saved picture when editing starts (once per file); undefined without one. */
function useSavedPicture(imageFile: string | null, loadImage: (imageFile: string) => Promise<string>): SavedPicture | undefined {
    const picture = useQuery({
        queryKey: overlayQueryKeys.image(imageFile),
        queryFn: imageFile === null ? skipToken : () => loadImage(imageFile),
    });

    if (imageFile === null) {
        return undefined;
    }
    if (picture.isError) {
        return { status: "failed" };
    }
    if (picture.data === undefined) {
        return { status: "loading" };
    }
    return { status: "loaded", url: picture.data };
}

/**
 * Some videos show wrong pictures after a jump to certain places (ADR 0050). One low line
 * with InfoAlert's icon, not its box, which would be higher than the times it belongs to.
 */
function JumpingPictureHint() {
    return (
        <p role="note" className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Info aria-hidden="true" className="size-4 shrink-0" />
            Picture jumps after Restart? Start a second earlier.
        </p>
    );
}

/**
 * A saved highlight with the fields of a new scene, all closed at first: often only a time is changed.
 * Restart and play sit right of the times, to try a start or end a second earlier or later.
 */
function HighlightEditor({ scene, savedDescription, imageFile, loadImage, members, tagFieldsFor, playback, currentTime, durationSeconds, captureFrame, framesBlocked, onChange, onCancel, onSave }: HighlightEditorProps) {
    // On success the editor closes (onSave ends the editing).
    const saving = useMutation({ mutationFn: onSave });
    let error: string | null = null;
    if (saving.error) {
        error = errorText(saving.error, "Could not save the highlight.");
    }
    const savedPicture = useSavedPicture(imageFile, loadImage);
    const problem = sceneProblem(scene);

    return (
        // Already inside the bordered list: a background instead of a second border.
        <li className="space-y-1.5 rounded-md bg-muted/50 p-1.5" aria-label="Edit highlight">
            {/* The buttons sit at the top, so they stay in place when a detail opens. */}
            <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-medium">Duration</h3>
                <div className="ml-auto flex gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={saving.isPending} onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button type="button" size="sm" disabled={saving.isPending || problem !== null} onClick={() => saving.mutate()}>
                        <PendingLabel pending={saving.isPending} label="Save highlight" pendingLabel="Saving…" />
                    </Button>
                </div>
            </div>
            {/* The times and what to know about them belong together, so they sit closer than the other rows. */}
            <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                    <SceneTimes
                        scene={scene}
                        onChange={(changes) => onChange({ ...scene, ...changes })}
                        currentTime={currentTime}
                        durationSeconds={durationSeconds}
                    />
                    <div className="-mr-1.5 ml-auto flex items-center gap-1">
                        <PlaybackProgress playback={playback} end={scene.end} />
                        <PlaybackButtons name="highlight" playback={playback} />
                    </div>
                </div>
                {problem && <p className="text-sm text-muted-foreground">{problem}</p>}
                {!problem && <JumpingPictureHint />}
            </div>
            <SceneDetailFields
                scene={scene}
                members={members}
                tagFieldsFor={tagFieldsFor}
                savedDescription={savedDescription}
                savedPicture={savedPicture}
                captureFrame={captureFrame}
                framesBlocked={framesBlocked}
                onChange={(changes) => onChange({ ...scene, ...changes })}
            />
            <FieldError>{error}</FieldError>
        </li>
    );
}
