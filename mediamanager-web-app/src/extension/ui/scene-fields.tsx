import { useId, useState, type ReactNode } from "react";
import { Clock, Image as ImageIcon, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { followMembersAndKeywords, highlightTitle, membersAndKeywordsTitle } from "@/routes/artists/components/videos/highlight-label";
import { toggleItem, type Scene } from "../lib/scenes";
import type { Member } from "../lib/types";
import { ChoiceChips } from "@/components/common/choice-chips";
import { RatingChoice } from "@/components/common/rating-choice";
import { TagFieldSets } from "@/components/common/tag-field-sets";
import { TimeInput } from "@/components/common/time-input";
import type { TagField } from "@/lib/tag-groups";

/** The tag fields of a highlight, which the overlay knows from the video: "Keywords", "Moments" or both. */
export type TagFieldsFor = (selected: string[]) => TagField[];

export type SceneChanges = Partial<Omit<Scene, "id">>;

type SceneTimesProps = {
    scene: Scene;
    onChange: (changes: SceneChanges) => void;
    /** Where the video is now, for the "set to current time" buttons. */
    currentTime: () => number;
    /** The video's length, so a typed time stays within it; null while unknown. */
    durationSeconds: number | null;
};

/** Start and end, each with its buttons, all in one line. Used for new scenes and saved highlights. */
export function SceneTimes({ scene, onChange, currentTime, durationSeconds }: SceneTimesProps) {
    return (
        <>
            <div className="flex items-center">
                <TimeInput label="Start" seconds={scene.start} durationSeconds={durationSeconds} onChange={(start) => onChange({ start, error: undefined })} />
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Set start to current time"
                    onClick={() => onChange({ start: Math.floor(currentTime()), error: undefined })}
                >
                    <Clock />
                </Button>
            </div>
            {/* "from – to", like "09:25–09:50" in the list, so the two times read as one scene. */}
            <span aria-hidden="true" className="text-muted-foreground">–</span>
            <div className="flex items-center">
                <TimeInput label="End" seconds={scene.end} durationSeconds={durationSeconds} onChange={(end) => onChange({ end, error: undefined })} />
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Set end to current time"
                    onClick={() => onChange({ end: Math.floor(currentTime()), error: undefined })}
                >
                    <Clock />
                </Button>
            </div>
        </>
    );
}

type SceneDetailFieldsProps = {
    scene: Scene;
    /** The members to offer; empty until the artist is known. */
    members: Member[];
    tagFieldsFor: TagFieldsFor;
    /** The saved highlight's description, to bring it back; empty for a new scene. */
    savedDescription?: string;
    /** The saved highlight's picture, which stays unless a new frame is taken; left out without one. */
    savedPicture?: SavedPicture;
    /** The frame shown now, for "Replace thumbnail"; null when there is none. */
    captureFrame: () => string | null;
    /** No frame of this video can be taken (DRM, ADR 0028), so no thumbnail can be taken. */
    framesBlocked?: boolean;
    /** Buttons right of the thumbnail, e.g. "Cancel" and "Save highlight", so they need no row of their own. */
    footer?: ReactNode;
    onChange: (changes: SceneChanges) => void;
};

/** A saved highlight's picture, loaded from Mediamanager through the background. */
export type SavedPicture =
    | { status: "loading" }
    | { status: "loaded"; url: string }
    | { status: "failed" };

type ScenePictureProps = {
    image: string | null;
    savedPicture: SavedPicture | undefined;
    footer: ReactNode;
    captureFrame: () => string | null;
    framesBlocked: boolean;
    /** A taken frame, or null to go back to no new picture (a saved highlight keeps its own). */
    onChange: (image: string | null) => void;
};

/** "Undo" has nothing to bring back; a frame taken before may itself be null. */
const NOTHING_TO_UNDO = undefined;

/**
 * The scene's picture (ADR 0027). The first frame of a scene is often a cut or
 * a blur, so the user can take the frame shown now instead, and undo that.
 */
function ScenePicture({ image, savedPicture, footer, captureFrame, framesBlocked, onChange }: ScenePictureProps) {
    // The last "Use current frame" found no frame, e.g. during an ad.
    const [noFrame, setNoFrame] = useState(false);
    // The picture before the first "Use current frame", so "Undo" brings it back: the
    // scene's first frame, or for a saved highlight null, which keeps its saved one.
    const [before, setBefore] = useState<string | null | undefined>(NOTHING_TO_UNDO);

    function takeFrame() {
        const frame = captureFrame();
        setNoFrame(frame === null);
        if (!frame) {
            return;
        }
        // Several frames in a row: "Undo" still goes back to the picture from the start.
        if (before === NOTHING_TO_UNDO) {
            setBefore(image);
        }
        onChange(frame);
    }

    function undo() {
        if (before === NOTHING_TO_UNDO) {
            return;
        }
        onChange(before);
        setBefore(NOTHING_TO_UNDO);
        setNoFrame(false);
    }

    // The newly taken frame, else the saved picture: always the one that will be kept.
    let shown: string | null = image;
    if (!shown && savedPicture?.status === "loaded") {
        shown = savedPicture.url;
    }

    let current: ReactNode = <p className="text-sm text-muted-foreground">No thumbnail yet.</p>;
    if (shown) {
        current = <img src={shown} alt="Thumbnail of the scene" className="aspect-video w-20 shrink-0 rounded-md object-cover" />;
    } else if (savedPicture?.status === "loading") {
        current = <Skeleton role="status" aria-label="Loading thumbnail" className="aspect-video w-20 shrink-0 rounded-md" />;
    } else if (savedPicture?.status === "failed") {
        current = <p className="text-sm text-muted-foreground">The saved thumbnail could not be loaded.</p>;
    } else if (framesBlocked) {
        current = <p className="text-sm text-muted-foreground">No thumbnail possible: protected video.</p>;
    }

    // "Replace" only says the truth when there is one; a saved one that is still loading counts.
    let takeLabel = "Take thumbnail";
    if (shown || savedPicture) {
        takeLabel = "Replace thumbnail";
    }

    return (
        <FieldSet className="gap-2">
            {/* The picture speaks for itself; a visible title would cost a line. */}
            <FieldLegend className="sr-only">Thumbnail</FieldLegend>
            <div className="flex flex-wrap items-center gap-2">
                {current}
                <Button type="button" size="sm" variant="outline" disabled={framesBlocked} onClick={takeFrame}>
                    <ImageIcon data-icon="inline-start" />
                    {takeLabel}
                </Button>
                {before !== NOTHING_TO_UNDO && (
                    <Button type="button" size="sm" variant="ghost" onClick={undo}>
                        <Undo2 data-icon="inline-start" />
                        Undo
                    </Button>
                )}
                {footer && <div className="ml-auto flex gap-2">{footer}</div>}
            </div>
            {noFrame && !framesBlocked && <p className="text-sm text-muted-foreground">No frame to take now: wait for the video, or for the ad to end.</p>}
        </FieldSet>
    );
}

/** Members, rating, keywords, description and picture of a scene or a saved highlight. */
export function SceneDetailFields({ scene, members, tagFieldsFor, savedDescription = "", savedPicture, captureFrame, framesBlocked = false, footer, onChange }: SceneDetailFieldsProps) {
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

            <TagFieldSets
                fields={tagFieldsFor(scene.keywords)}
                onToggle={(tag) => changeChoice(scene.memberIds, toggleItem(scene.keywords, tag))}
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
                savedPicture={savedPicture}
                footer={footer}
                captureFrame={captureFrame}
                framesBlocked={framesBlocked}
                onChange={(image) => onChange({ image })}
            />
        </>
    );
}
