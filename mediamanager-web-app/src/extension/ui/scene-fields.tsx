import { useId } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toggleItem, type Scene } from "../lib/scenes";
import type { Member } from "../lib/types";
import { ChoiceChips } from "@/components/common/choice-chips";
import { KeywordPicker } from "./keyword-picker";
import { TimeInput } from "./time-input";

export type SceneChanges = Partial<Omit<Scene, "id">>;

type SceneTimesProps = {
    scene: Scene;
    onChange: (changes: SceneChanges) => void;
    /** Where the video is now, for the "set to current time" buttons. */
    currentTime: () => number;
};

/** Start and end with their clock buttons, all in one line. Used for new scenes and saved highlights. */
export function SceneTimes({ scene, onChange, currentTime }: SceneTimesProps) {
    return (
        <>
            <TimeInput label="Start" seconds={scene.start} onChange={(start) => onChange({ start, error: undefined })} />
            <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Set start to current time"
                title="Set start to current time"
                onClick={() => onChange({ start: Math.floor(currentTime()), error: undefined })}
            >
                <Clock />
            </Button>
            <TimeInput label="End" seconds={scene.end} onChange={(end) => onChange({ end, error: undefined })} />
            <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Set end to current time"
                title="Set end to current time"
                onClick={() => onChange({ end: Math.floor(currentTime()), error: undefined })}
            >
                <Clock />
            </Button>
        </>
    );
}

type SceneDetailFieldsProps = {
    scene: Scene;
    /** The members to offer; empty until the artist is known. */
    members: Member[];
    keywords: string[];
    /** Shown in the empty description: the title the highlight gets without one. */
    fallbackTitle: string;
    onChange: (changes: SceneChanges) => void;
};

/** Members, keywords and description of a scene or a saved highlight. */
export function SceneDetailFields({ scene, members, keywords, fallbackTitle, onChange }: SceneDetailFieldsProps) {
    const descriptionId = useId();
    return (
        <>
            <FieldSet className="gap-2">
                <FieldLegend variant="label">Members</FieldLegend>
                {members.length === 0 && <p className="text-sm text-muted-foreground">Choose the artist to pick members.</p>}
                <ChoiceChips
                    kind="member"
                    options={members.map((member) => ({ value: member.id, label: member.name }))}
                    selected={scene.memberIds}
                    onToggle={(id) => onChange({ memberIds: toggleItem(scene.memberIds, id), error: undefined })}
                />
            </FieldSet>

            <KeywordPicker
                selected={scene.keywords}
                keywords={keywords}
                onChange={(next) => onChange({ keywords: next, error: undefined })}
            />

            <Field className="gap-2">
                <FieldLabel htmlFor={descriptionId}>Description</FieldLabel>
                <Input
                    id={descriptionId}
                    value={scene.description}
                    placeholder={fallbackTitle}
                    onChange={(event) => onChange({ description: event.target.value })}
                />
            </Field>
        </>
    );
}
