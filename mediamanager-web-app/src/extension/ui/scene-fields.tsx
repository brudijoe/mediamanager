import { useId, useState, type ReactNode } from "react";
import { ClockArrowRight, ClockCheck, Image as ImageIcon } from "lucide-react";
import { UndoIconButton } from "@/components/common/undo-icon-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { followMembersAndKeywords, highlightTitle, membersAndKeywordsTitle } from "@/routes/artists/components/videos/highlight-label";
import { toggleItem } from "@/lib/toggle-item";
import type { Scene } from "../lib/scenes";
import type { Member } from "../lib/types";
import { ChoiceChips } from "@/components/common/choice-chips";
import { RatingChoice } from "@/components/common/rating-choice";
import { TagFieldSets } from "@/components/common/tag-field-sets";
import { TimeInput } from "@/components/common/time-input";
import { tagFieldsTitle, type TagField } from "@/lib/tag-groups";
import { DetailButton } from "./detail-button";
import { DetailContent, DetailContents } from "./detail-content";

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

/** Start and end in one line, each with its own clock for "set to current time", the time, a second earlier and later. Used for new scenes and saved highlights. */
export function SceneTimes({ scene, onChange, currentTime, durationSeconds }: SceneTimesProps) {
    return (
        <>
            {/* Moved left by the button's empty edge, so the clock starts where the labels below start. */}
            <div className="-ml-1.5 flex items-center">
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Set start to current time"
                    onClick={() => onChange({ start: Math.floor(currentTime()), error: undefined })}
                >
                    <ClockArrowRight />
                </Button>
                <TimeInput label="Start" seconds={scene.start} durationSeconds={durationSeconds} onChange={(start) => onChange({ start, error: undefined })} />
            </div>
            {/* "from – to", like "09:25–09:50" in the list, so the two times read as one scene. */}
            <span aria-hidden="true" className="text-muted-foreground">–</span>
            <div className="flex items-center">
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Set end to current time"
                    onClick={() => onChange({ end: Math.floor(currentTime()), error: undefined })}
                >
                    <ClockCheck />
                </Button>
                <TimeInput label="End" seconds={scene.end} durationSeconds={durationSeconds} onChange={(end) => onChange({ end, error: undefined })} />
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
    /** The detail that is open at first; left out, all are closed. */
    initialDetail?: SceneDetail;
    onChange: (changes: SceneChanges) => void;
};

export type SceneDetail = "members" | "rating" | "tags" | "description" | "thumbnail";

/** A saved highlight's picture, loaded from Mediamanager through the background. */
export type SavedPicture =
    | { status: "loading" }
    | { status: "loaded"; url: string }
    | { status: "failed" };

type ScenePictureProps = {
    image: string | null;
    savedPicture: SavedPicture | undefined;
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
function ScenePicture({ image, savedPicture, captureFrame, framesBlocked, onChange }: ScenePictureProps) {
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
            <FieldLegend className="sr-only">Thumbnail</FieldLegend>
            <div className="flex flex-wrap items-center gap-2">
                {current}
                <Button type="button" size="sm" variant="outline" disabled={framesBlocked} onClick={takeFrame}>
                    <ImageIcon data-icon="inline-start" />
                    {takeLabel}
                </Button>
                {before !== NOTHING_TO_UNDO && (
                    <UndoIconButton label="Undo new thumbnail" onClick={undo} />
                )}
            </div>
            {noFrame && !framesBlocked && <p className="text-sm text-muted-foreground">No frame to take now: wait for the video, or for the ad to end.</p>}
        </FieldSet>
    );
}

/**
 * Members, rating, keywords, description and picture of a scene or a saved highlight: one row of
 * buttons that opens one of them at a time, like the video's details, because most are not needed
 * at once and all together cover the video.
 */
export function SceneDetailFields({ scene, members, tagFieldsFor, savedDescription = "", savedPicture, captureFrame, framesBlocked = false, initialDetail, onChange }: SceneDetailFieldsProps) {
    const descriptionId = useId();
    const ratingId = useId();
    const contentId = useId();
    const [openDetail, setOpenDetail] = useState<SceneDetail | null>(initialDetail ?? null);
    const tagFields = tagFieldsFor(scene.keywords);

    function buttonProps(detail: SceneDetail) {
        const open = openDetail === detail;
        return {
            open,
            controls: contentId,
            onClick: () => setOpenDetail(open ? null : detail),
        };
    }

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
        <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1">
                <DetailButton title="Members" {...buttonProps("members")} />
                {/* Rating before keywords, like in the app's dialogs: keywords and description belong together. */}
                <DetailButton title="Rating" {...buttonProps("rating")} />
                <DetailButton title={tagFieldsTitle(tagFields)} {...buttonProps("tags")} />
                <DetailButton title="Description" {...buttonProps("description")} />
                <DetailButton title="Thumbnail" {...buttonProps("thumbnail")} />
            </div>

            <DetailContents id={contentId} closed={openDetail === null}>
                <DetailContent open={openDetail === "members"}>
                    <FieldSet className="gap-2">
                        <FieldLegend className="sr-only">Members</FieldLegend>
                        {members.length === 0 && <p className="text-sm text-muted-foreground">Choose the artist to pick members.</p>}
                        <ChoiceChips
                            kind="member"
                            options={members.map((member) => ({ value: member.id, label: member.name }))}
                            selected={scene.memberIds}
                            onToggle={(id) => changeChoice(toggleItem(scene.memberIds, id), scene.keywords)}
                        />
                    </FieldSet>
                </DetailContent>
                <DetailContent open={openDetail === "rating"}>
                    <FieldSet className="gap-2">
                        <FieldLegend className="sr-only">Rating</FieldLegend>
                        <RatingChoice
                            idPrefix={ratingId}
                            value={{ rating: scene.rating ?? null, skipped: false }}
                            onValueChange={(next) => onChange({ rating: next.rating, error: undefined })}
                            withSkip={false}
                        />
                    </FieldSet>
                </DetailContent>
                <DetailContent open={openDetail === "tags"}>
                    <div className="space-y-3">
                        <TagFieldSets
                            fields={tagFields}
                            onToggle={(tag) => changeChoice(scene.memberIds, toggleItem(scene.keywords, tag))}
                            hideSingleLegend
                        />
                    </div>
                </DetailContent>
                <DetailContent open={openDetail === "description"}>
                    <Field className="gap-2">
                        <FieldLabel htmlFor={descriptionId} className="sr-only">Description</FieldLabel>
                        {/* As high as its text; it grows a little with longer text, then scrolls, to keep the overlay low. */}
                        <DescriptionTextarea
                            id={descriptionId}
                            className="max-h-24 resize-none"
                            value={scene.description}
                            savedValue={savedDescription}
                            placeholder={fallbackTitle}
                            suggestion={titleOf(scene.memberIds, scene.keywords)}
                            onValueChange={(description) => onChange({ description })}
                        />
                    </Field>
                </DetailContent>
                <DetailContent open={openDetail === "thumbnail"}>
                    <ScenePicture
                        // Drafts kept from before pictures existed have none.
                        image={scene.image ?? null}
                        savedPicture={savedPicture}
                        captureFrame={captureFrame}
                        framesBlocked={framesBlocked}
                        onChange={(image) => onChange({ image })}
                    />
                </DetailContent>
            </DetailContents>
        </div>
    );
}
