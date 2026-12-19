import { useState } from "react";
import { ChevronDown, ChevronUp, Pause, Play, Trash2 } from "lucide-react";
import { destructiveGhostClassName } from "@/components/common/destructive-ghost";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { formatHighlightTime, highlightTitle } from "@/routes/artists/components/videos/highlight-label";
import { sceneProblem, type Scene } from "../lib/scenes";
import type { Member } from "../lib/types";
import { SceneDetailFields, SceneTimes, type SceneChanges } from "./scene-fields";

type SceneEditorProps = {
    scene: Scene;
    /** The members in the video (or all of the artist's); empty until the artist is known. */
    members: Member[];
    keywords: string[];
    onChange: (changes: SceneChanges) => void;
    onRemove: () => void;
    onPlay: () => void;
    onPause: () => void;
    /** Where the video is now, for the "set to current time" buttons. */
    currentTime: () => number;
};

export function SceneEditor({ scene, members, keywords, onChange, onRemove, onPlay, onPause, currentTime }: SceneEditorProps) {
    const selectedMembers = members.filter((member) => scene.memberIds.includes(member.id));
    const fallbackTitle = highlightTitle({ description: null, members: selectedMembers, keywords: scene.keywords });
    const timeLabel = formatHighlightTime({ positionSeconds: scene.start, endSeconds: scene.end });
    const problem = sceneProblem(scene);
    const summary = scene.description || fallbackTitle;
    // Collapsed, a scene takes one line, so several fit above the timeline.
    const [open, setOpen] = useState(true);

    return (
        <li className="space-y-3 rounded-lg border p-3" aria-label={`Scene ${timeLabel}`}>
            {/* What the user sets on the left, what they do with the scene on the right, like a card's action row. */}
            <div className="flex flex-wrap items-center gap-2">
                {open && <SceneTimes scene={scene} onChange={onChange} currentTime={currentTime} />}
                {!open && (
                    <p className="min-w-0 flex-1 text-sm break-words">
                        <span className="font-mono tabular-nums">{timeLabel}</span>
                        {summary && ` · ${summary}`}
                    </p>
                )}
                <div className="ml-auto flex gap-1">
                    <Button type="button" size="icon-sm" variant="ghost" aria-label="Play scene" onClick={onPlay}>
                        <Play />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" aria-label="Pause video" onClick={onPause}>
                        <Pause />
                    </Button>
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
                    keywords={keywords}
                    fallbackTitle={fallbackTitle}
                    onChange={onChange}
                />
            )}

            <FieldError>{scene.error}</FieldError>
        </li>
    );
}
