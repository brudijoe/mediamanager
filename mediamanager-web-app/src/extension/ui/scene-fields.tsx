import { useId, useState } from "react";
import { Clock, Image as ImageIcon } from "lucide-react";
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
    /** The saved highlight already has a picture, which stays unless a new frame is taken. */
    hasSavedPicture?: boolean;
    /** The frame shown now, for "Use current frame"; null when there is none. */
    captureFrame: () => string | null;
    /** No frame of this video can be taken (DRM, ADR 0028), so "Use current frame" is off. */
    framesBlocked?: boolean;
    onChange: (changes: SceneChanges) => void;
};

type ScenePictureProps = {
    image: string | null;
    hasSavedPicture: boolean;
    captureFrame: () => string | null;
    framesBlocked: boolean;
    onChange: (image: string) => void;
};

/**
 * The scene's picture (ADR 0027). The first frame of a scene is often a cut or
 * a blur, so the user can take the frame shown now instead.
 */
function ScenePicture({ image, hasSavedPicture, captureFrame, framesBlocked, onChange }: ScenePictureProps) {
    // The last "Use current frame" found no frame, e.g. during an ad.
    const [noFrame, setNoFrame] = useState(false);

    function takeFrame() {
        const frame = captureFrame();
        setNoFrame(frame === null);
        if (frame) {
            onChange(frame);
        }
    }

    let hint = "No picture yet.";
    if (hasSavedPicture) {
        hint = "The saved picture stays.";
    }
    if (framesBlocked) {
        hint = "No picture possible: protected video.";
    }
    return (
        <FieldSet className="gap-2">
            <FieldLegend variant="label">Picture</FieldLegend>
            <div className="flex flex-wrap items-center gap-2">
                {image && <img src={image} alt="Picture of the scene" className="aspect-video w-20 shrink-0 rounded-md object-cover" />}
                {!image && <p className="text-sm text-muted-foreground">{hint}</p>}
                <Button type="button" size="sm" variant="outline" disabled={framesBlocked} onClick={takeFrame}>
                    <ImageIcon data-icon="inline-start" />
                    Use current frame
                </Button>
            </div>
            {noFrame && !framesBlocked && <p className="text-sm text-muted-foreground">No frame to take now: wait for the video, or for the ad to end.</p>}
        </FieldSet>
    );
}

/** Members, rating, keywords, description and picture of a scene or a saved highlight. */
export function SceneDetailFields({ scene, members, keywords, savedDescription = "", hasSavedPicture = false, captureFrame, framesBlocked = false, onChange }: SceneDetailFieldsProps) {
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

            <ScenePicture
                // Drafts kept from before pictures existed have none.
                image={scene.image ?? null}
                hasSavedPicture={hasSavedPicture}
                captureFrame={captureFrame}
                framesBlocked={framesBlocked}
                onChange={(image) => onChange({ image })}
            />
        </>
    );
}
