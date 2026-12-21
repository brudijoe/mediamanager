import { useId } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { followMembersAndKeywords, highlightTitle, membersAndKeywordsTitle } from "@/routes/artists/components/videos/highlight-label";
import { toggleItem, type Scene } from "../lib/scenes";
import type { Member } from "../lib/types";
import { ChoiceChips } from "@/components/common/choice-chips";
import { RatingChoice } from "@/components/common/rating-choice";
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
    /** The saved highlight's description, to bring it back; empty for a new scene. */
    savedDescription?: string;
    onChange: (changes: SceneChanges) => void;
};

/** Members, rating, keywords and description of a scene or a saved highlight. */
export function SceneDetailFields({ scene, members, keywords, savedDescription = "", onChange }: SceneDetailFieldsProps) {
    const descriptionId = useId();
    const ratingId = useId();

    function titleOf(memberIds: number[], chosenKeywords: string[]): string {
        const chosenMembers = members.filter((member) => memberIds.includes(member.id));
        return membersAndKeywordsTitle(chosenMembers, chosenKeywords);
    }

    /** Chosen members and keywords also fill the description, until the user types their own. */
    function changeChoice(memberIds: number[], chosenKeywords: string[]) {
        const description = followMembersAndKeywords(
            scene.description,
            titleOf(scene.memberIds, scene.keywords),
            titleOf(memberIds, chosenKeywords),
        );
        onChange({ memberIds, keywords: chosenKeywords, description, error: undefined });
    }

    // Shown in the empty description: the title the highlight gets without one.
    const fallbackTitle = highlightTitle({ description: null, members: members.filter((member) => scene.memberIds.includes(member.id)), keywords: scene.keywords });
    return (
        <>
            <FieldSet className="gap-2">
                <FieldLegend variant="label">Members</FieldLegend>
                {members.length === 0 && <p className="text-sm text-muted-foreground">Choose the artist to pick members.</p>}
                <ChoiceChips
                    kind="member"
                    options={members.map((member) => ({ value: member.id, label: member.name }))}
                    selected={scene.memberIds}
                    onToggle={(id) => changeChoice(toggleItem(scene.memberIds, id), scene.keywords)}
                />
            </FieldSet>

            {/* Rating before keywords, like in the app's dialogs: keywords and description belong together. */}
            <FieldSet className="gap-2">
                <FieldLegend variant="label">Rating</FieldLegend>
                <RatingChoice
                    idPrefix={ratingId}
                    value={{ rating: scene.rating ?? null, skipped: false }}
                    onValueChange={(next) => onChange({ rating: next.rating, error: undefined })}
                    withSkip={false}
                />
            </FieldSet>

            <KeywordPicker
                selected={scene.keywords}
                keywords={keywords}
                onChange={(next) => changeChoice(scene.memberIds, next)}
            />

            <Field className="gap-2">
                <FieldLabel htmlFor={descriptionId}>Description</FieldLabel>
                {/* As high as its text; it grows a little with longer text, then scrolls, to keep the overlay low. */}
                <DescriptionTextarea
                    id={descriptionId}
                    className="max-h-24 resize-none"
                    value={scene.description}
                    savedValue={savedDescription}
                    placeholder={fallbackTitle}
                    onValueChange={(description) => onChange({ description })}
                />
            </Field>
        </>
    );
}
