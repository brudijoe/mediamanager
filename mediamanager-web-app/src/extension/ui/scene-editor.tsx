import { useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { formatHighlightTime, highlightTitle } from "@/routes/artists/components/videos/highlight-label";
import { sceneProblem, type Scene } from "../lib/scenes";
import type { Member } from "../lib/types";
import { PlaybackButtons, PlaybackProgress, type Playback } from "./playback-buttons";
import { SceneDetailFields, SceneTimes, type SceneChanges, type TagFieldsFor } from "./scene-fields";

type SceneEditorProps = {
    scene: Scene;
    /** All of the artist's members and the others in the video; empty until the artist is known. */
    members: Member[];
    tagFieldsFor: TagFieldsFor;
    onChange: (changes: SceneChanges) => void;
    onRemove: () => void;
    /** Controls the video for this scene, from its start to its end. */
    playback: Playback;
    /** Where the video is now, for the "set to current time" buttons. */
    currentTime: () => number;
    /** The video's length, so a typed time stays within it; null while unknown. */
    durationSeconds: number | null;
    /** The frame shown now, for "Replace thumbnail". */
    captureFrame: () => string | null;
    /** No frame of this video can be taken (DRM, ADR 0028). */
    framesBlocked: boolean;
};

export function SceneEditor({ scene, members, tagFieldsFor, onChange, onRemove, playback, currentTime, durationSeconds, captureFrame, framesBlocked }: SceneEditorProps) {
    const selectedMembers = members.filter((member) => scene.memberIds.includes(member.id));
    const fallbackTitle = highlightTitle({ description: null, members: selectedMembers, keywords: scene.keywords });
    const timeLabel = formatHighlightTime({ positionSeconds: scene.start, endSeconds: scene.end });
    const problem = sceneProblem(scene);
    const summary = scene.description || fallbackTitle;
    // Collapsed, a scene takes one line, so several fit above the timeline.
    const [open, setOpen] = useState(true);

    return (
        <li className="space-y-1.5 rounded-lg border p-1.5" aria-label={`Scene ${timeLabel}`}>
            {/* What the user sets on the left, what they do with the scene on the right, like a card's action row. */}
            <div className="flex flex-wrap items-center gap-2">
                {open && <SceneTimes scene={scene} onChange={onChange} currentTime={currentTime} durationSeconds={durationSeconds} />}
                {!open && (
                    <p className="min-w-0 flex-1 text-sm break-words">
                        <span className="font-mono tabular-nums">{timeLabel}</span>
                        {summary && ` · ${summary}`}
                    </p>
                )}
                <div className="ml-auto flex items-center gap-1">
                    <PlaybackProgress playback={playback} end={scene.end} />
                    <PlaybackButtons name="scene" playback={playback} />
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className={destructiveGhostClassName}
                        aria-label="Delete scene"
                        onClick={onRemove}
                    >
                        <Trash2 />
                    </Button>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="aria-expanded:bg-muted/50"
                        aria-label={open ? "Collapse scene" : "Expand scene"}
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        {open ? <ChevronUp /> : <ChevronDown />}
                    </Button>
                </div>
            </div>
            {problem && <p className="text-sm text-muted-foreground">{problem}</p>}

            {open && (
                <SceneDetailFields
                    scene={scene}
                    members={members}
                    tagFieldsFor={tagFieldsFor}
                    captureFrame={captureFrame}
                    framesBlocked={framesBlocked}
                    // A new scene needs its members first, like a video.
                    initialDetail="members"
                    onChange={onChange}
                />
            )}

            <FieldError>{scene.error}</FieldError>
        </li>
    );
}
