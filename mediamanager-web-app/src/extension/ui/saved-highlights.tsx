import { useState } from "react";
import { Pause, Play, Trash2 } from "lucide-react";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { PendingLabel } from "@/components/common/pending-label";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { formatHighlightTime, highlightTitle } from "@/routes/artists/components/videos/highlight-label";
import { sceneProblem, toHighlightInput, type Scene } from "../lib/scenes";
import type { HighlightInput, Member, Video } from "../lib/types";
import { SceneDetailFields, SceneTimes } from "./scene-fields";

type Highlight = Video["highlights"][number];

type SavedHighlightsProps = {
    highlights: Video["highlights"];
    /** The members a highlight can name: those of the video in Mediamanager. */
    members: Member[];
    keywords: string[];
    /** Plays the highlight from its start to its end. */
    onPlay: (highlight: Highlight) => void;
    onPause: () => void;
    /** Where the video is now, for the "set to current time" buttons while editing. */
    currentTime: () => number;
    /** Saves the changed highlight in Mediamanager; throws with the reason when it fails. */
    onSave: (highlightId: number, highlight: HighlightInput) => Promise<void>;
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
        memberIds: highlight.members.map((member) => member.id),
        keywords: highlight.keywords,
    };
}

/**
 * Time and title, with play, pause, edit and delete at the right like a scene.
 * The overlay cannot open a dialog (see CLAUDE.md), so editing and deleting
 * happen in the row.
 */
function SavedHighlightRow({ highlight, members, keywords, onPlay, onPause, currentTime, onSave, onDelete }: SavedHighlightRowProps) {
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // The highlight being edited, null while it is only shown.
    const [editing, setEditing] = useState<Scene | null>(null);
    const time = formatHighlightTime(highlight);

    async function confirmDelete() {
        setDeleting(true);
        setError(null);
        try {
            await onDelete(highlight.id);
        } catch (deleteError) {
            setError(errorText(deleteError, "Could not delete the highlight."));
            setDeleting(false);
        }
    }

    if (editing) {
        return (
            <HighlightEditor
                scene={editing}
                members={members}
                keywords={keywords}
                currentTime={currentTime}
                onChange={setEditing}
                onCancel={() => setEditing(null)}
                onSave={async () => {
                    await onSave(highlight.id, toHighlightInput(editing));
                    setEditing(null);
                }}
            />
        );
    }

    let actions = (
        <>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Play ${time}`} onClick={() => onPlay(highlight)}>
                <Play />
            </Button>
            <Button type="button" size="icon-sm" variant="ghost" aria-label="Pause video" onClick={onPause}>
                <Pause />
            </Button>
            <EditIconButton thing="highlight" label={`Edit highlight ${time}`} onClick={() => setEditing(toScene(highlight))} />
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
        </>
    );
    if (confirming) {
        actions = (
            <>
                <Button type="button" size="sm" variant="outline" disabled={deleting} onClick={() => setConfirming(false)}>
                    Cancel
                </Button>
                <Button type="button" size="sm" variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>
                    <PendingLabel pending={deleting} label="Delete highlight" pendingLabel="Deleting…" />
                </Button>
            </>
        );
    }

    return (
        <li className="space-y-1 rounded-md px-2 py-1 hover:bg-muted/50">
            <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono text-sm tabular-nums">{time}</span>
                <span className="min-w-0 flex-1 text-sm break-words">{highlightTitle(highlight)}</span>
                <div className="flex shrink-0 gap-1">{actions}</div>
            </div>
            <FieldError>{error}</FieldError>
        </li>
    );
}

type HighlightEditorProps = {
    scene: Scene;
    members: Member[];
    keywords: string[];
    currentTime: () => number;
    onChange: (scene: Scene) => void;
    onCancel: () => void;
    /** Throws with the reason when saving fails. */
    onSave: () => Promise<void>;
};

/** A saved highlight with the fields of a new scene; cancel and save take the place of its actions. */
function HighlightEditor({ scene, members, keywords, currentTime, onChange, onCancel, onSave }: HighlightEditorProps) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const selectedMembers = members.filter((member) => scene.memberIds.includes(member.id));
    const fallbackTitle = highlightTitle({ description: null, members: selectedMembers, keywords: scene.keywords });
    const problem = sceneProblem(scene);

    async function save() {
        setSaving(true);
        setError(null);
        try {
            await onSave();
        } catch (saveError) {
            setError(errorText(saveError, "Could not save the highlight."));
            setSaving(false);
        }
    }

    return (
        // Already inside the bordered list: a background instead of a second border.
        <li className="space-y-3 rounded-md bg-muted/50 p-2" aria-label="Edit highlight">
            <div className="flex flex-wrap items-center gap-2">
                <SceneTimes scene={scene} onChange={(changes) => onChange({ ...scene, ...changes })} currentTime={currentTime} />
                <div className="ml-auto flex gap-2">
                    <Button type="button" size="sm" variant="outline" disabled={saving} onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button type="button" size="sm" disabled={saving || problem !== null} onClick={() => void save()}>
                        <PendingLabel pending={saving} label="Save highlight" pendingLabel="Saving…" />
                    </Button>
                </div>
            </div>
            {problem && <p className="text-sm text-muted-foreground">{problem}</p>}
            <SceneDetailFields
                scene={scene}
                members={members}
                keywords={keywords}
                fallbackTitle={fallbackTitle}
                onChange={(changes) => onChange({ ...scene, ...changes })}
            />
            <FieldError>{error}</FieldError>
        </li>
    );
}
