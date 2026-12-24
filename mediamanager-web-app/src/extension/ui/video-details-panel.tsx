import { useId, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { ChoiceChips } from "@/components/common/choice-chips";
import { PendingLabel } from "@/components/common/pending-label";
import { WarningAlert } from "@/components/common/warning-alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { getHighlightKeywords } from "@/lib/video-keywords";
import { onlyHighlightTitle } from "@/routes/artists/components/videos/highlight-label";
import { DETAIL_FIELD_ORDER, getDetailErrors, getSavedDescription, getTitleDescription, type DetailErrors } from "@/lib/video-details";
import { VideoMemberGroup } from "@/pages/video-member-group";
import { RatingChoice } from "@/components/common/rating-choice";
import type { EditedDetails } from "../lib/save-details";
import { toggleItem } from "../lib/scenes";
import type { Artist, Video } from "../lib/types";
import { ArtistPicker } from "./artist-picker";
import { DetailButton } from "./detail-button";

type Status = EditedDetails["status"];

const STATUS_OPTIONS: { value: Status; label: string }[] = [
    { value: "to-watch", label: "To-Watch" },
    { value: "watching", label: "Watching" },
    { value: "watched", label: "Watched" },
    { value: "archived", label: "Archived" },
];

export type DetailSection = "members" | "status" | "rating" | "keywords" | "description";

// The overlay has no counts of videos per member, so members keep the artist's order.
const NO_VIDEO_COUNTS = new Map<number, number>();

type VideoDetailsPanelProps = {
    /** Null when the video is not in Mediamanager yet; saving adds it. */
    video: Video | null;
    artists: Artist[];
    /** The video's artist, or the one chosen above the panel. */
    artistId: number | null;
    /** The artist picker above the panel; a missing artist moves the focus there. */
    artistField: RefObject<HTMLElement | null>;
    /** The keywords that fit the video. */
    keywords: string[];
    /** The members in the video; the scenes offer only these. */
    memberIds: number[];
    onMemberIdsChange: (memberIds: number[]) => void;
    /** The video's page in Mediamanager, where a missing date is added. */
    videoPageUrl: string | null;
    onSave: (details: EditedDetails) => Promise<void>;
    /**
     * The detail open below the row, null with all closed. Kept by the overlay:
     * saving builds the panel anew, which must not open a closed detail again.
     */
    openSection: DetailSection | null;
    onOpenSectionChange: (section: DetailSection | null) => void;
};

function errorText(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return "Could not save the details.";
}

/** Puts the cursor into the first control of a missing field, so the user sees what is missing. */
function focusField(field: RefObject<HTMLElement | null>) {
    const control = field.current?.querySelector<HTMLElement>("input:not([type='hidden']), textarea, button, [role='radio']");
    field.current?.scrollIntoView({ block: "center" });
    control?.focus({ preventScroll: true });
}

/**
 * The video's details, like the app's details dialog: members (also of a
 * collaboration), status, rating, keywords and description. The details are
 * one row of buttons with the save button at its end, and only one of them is
 * open below the row; the members start open, because they are what the
 * scenes need. The date comes from YouTube; when it is missing, the page
 * in Mediamanager adds it (no date picker here: its popup would open outside
 * the overlay).
 */
export function VideoDetailsPanel({
    video, artists, artistId, artistField, keywords, memberIds, onMemberIdsChange, videoPageUrl, onSave, openSection, onOpenSectionChange,
}: VideoDetailsPanelProps) {
    const descriptionId = useId();
    const collaborationId = useId();
    const contentId = useId();
    const [status, setStatus] = useState<Status>(video?.status ?? "watching");
    const [rating, setRating] = useState({ rating: video?.rating ?? null, skipped: video?.skipped ?? false });
    // Only the user's own text; empty shows the YouTube title.
    const savedDescription = video ? getSavedDescription(video) : "";
    const [description, setDescription] = useState(savedDescription);
    const [isCollaboration, setIsCollaboration] = useState(video?.isCollaboration ?? false);
    // Artists added to the collaboration here; artists of chosen members are shown anyway.
    const [addedArtistIds, setAddedArtistIds] = useState<number[]>([]);
    // Only keywords set on the video itself are saved; highlight keywords are added on display.
    const highlightKeywords = video ? getHighlightKeywords(video) : [];
    const [videoKeywords, setVideoKeywords] = useState(
        (video?.keywords ?? []).filter((keyword) => !highlightKeywords.includes(keyword)),
    );
    // Chosen ones stay visible although they are in another group, so they can be removed.
    const keywordNames = [...new Set([...keywords, ...videoKeywords, ...highlightKeywords])];
    const [showErrors, setShowErrors] = useState(false);
    // On success the overlay builds the panel anew from the saved video (its `key`).
    const saving = useMutation({ mutationFn: onSave });
    let saveError: string | null = null;
    if (saving.error) {
        saveError = errorText(saving.error);
    }
    const publishedAtField = useRef<HTMLDivElement>(null);
    // The section that holds each required field, opened when the field is missing.
    const sectionOfField: Record<keyof DetailErrors, DetailSection | null> = {
        publishedAt: null,
        artist: "members",
    };

    const mainArtist = artists.find((artist) => artist.id === artistId);
    const collaborationArtists = artists.filter((artist) => {
        if (!isCollaboration || artist.id === artistId) {
            return false;
        }
        const wasAdded = addedArtistIds.includes(artist.id);
        const hasChosenMember = artist.members.some((member) => memberIds.includes(member.id));
        return wasAdded || hasChosenMember;
    });
    const addableArtists = artists.filter((artist) => artist.id !== artistId
        && !collaborationArtists.some((added) => added.id === artist.id));

    const errors = getDetailErrors({
        needsPublishedAt: false,
        publishedAt: "",
        status,
        artistId,
        // A new video's channel is only known once it is saved.
        artistOptional: video !== null && video.entertainmentChannelId !== null,
    });
    const visibleErrors: DetailErrors = showErrors ? errors : {};

    function toggleSection(section: DetailSection) {
        if (openSection === section) {
            onOpenSectionChange(null);
        } else {
            onOpenSectionChange(section);
        }
    }

    function changeCollaboration(enabled: boolean) {
        setIsCollaboration(enabled);
        if (!enabled) {
            setAddedArtistIds([]);
            onMemberIdsChange(memberIds.filter((id) => mainArtist?.members.some((member) => member.id === id)));
        }
    }

    function removeCollaborationArtist(artist: Artist) {
        setAddedArtistIds((current) => current.filter((id) => id !== artist.id));
        onMemberIdsChange(memberIds.filter((id) => !artist.members.some((member) => member.id === id)));
    }

    function save() {
        const firstMissing = DETAIL_FIELD_ORDER.find((field) => errors[field]);
        if (firstMissing) {
            // Open the first missing detail at once, so the focus can move into it; the others turn red in the row.
            const section = sectionOfField[firstMissing];
            flushSync(() => {
                setShowErrors(true);
                if (section) {
                    onOpenSectionChange(section);
                }
            });
            const fields = {
                publishedAt: publishedAtField,
                artist: artistField,
            };
            focusField(fields[firstMissing]);
            return;
        }
        saving.mutate({
            status,
            rating: rating.rating,
            skipped: rating.skipped,
            description: description.trim() || null,
            artistId,
            isCollaboration,
            memberIds,
            keywords: videoKeywords,
        });
    }

    const collaborationCheckbox = (
        <Field orientation="horizontal" className="w-auto items-center gap-2">
            <Checkbox id={collaborationId} checked={isCollaboration} onCheckedChange={changeCollaboration} />
            <FieldLabel htmlFor={collaborationId} className="font-normal">Crossover / collaboration</FieldLabel>
        </Field>
    );

    function buttonProps(section: DetailSection) {
        return {
            open: openSection === section,
            controls: contentId,
            onClick: () => toggleSection(section),
        };
    }

    return (
        <div role="group" aria-label="Video details" className="space-y-1">
            {video && !video.publishedAt && (
                <div ref={publishedAtField} className="pb-2">
                    <WarningAlert
                        title="YouTube did not provide a publication date."
                        action={videoPageUrl && (
                            // A real link (not a Button with an <a>), so it keeps the link role.
                            <a
                                href={videoPageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={buttonVariants({ variant: "outline", size: "sm" })}
                            >
                                <ExternalLink aria-hidden="true" />
                                Open in Mediamanager
                            </a>
                        )}
                    >
                        Add it on the video&apos;s page in Mediamanager.
                    </WarningAlert>
                </div>
            )}

            {/* Save at the end of the row: one line less, and it stays in the same place. */}
            <div className="flex flex-wrap items-center gap-1">
                <DetailButton
                    title="Members"
                    // The artist is chosen above, so its error opens the members.
                    invalid={Boolean(visibleErrors.artist)}
                    {...buttonProps("members")}
                />
                <DetailButton title="Status" {...buttonProps("status")} />
                {/* Rating before keywords, like in the app: keywords and description describe the video together. */}
                <DetailButton title="Rating" {...buttonProps("rating")} />
                <DetailButton title="Keywords" {...buttonProps("keywords")} />
                <DetailButton title="Description" {...buttonProps("description")} />
                <Button type="button" size="sm" className="ml-auto" disabled={saving.isPending} onClick={save}>
                    <PendingLabel pending={saving.isPending} label="Save video" pendingLabel="Saving…" />
                </Button>
            </div>

            {/* Inset on the left only, under the buttons' labels; on the right the fields end where "Save video" does. */}
            <div id={contentId} className="pl-2 pt-2 pb-1 empty:hidden">
                {openSection === "members" && (
                    <FieldSet className="gap-3">
                        <FieldLegend className="sr-only">Members in the video</FieldLegend>
                        <FieldError>{visibleErrors.artist && "Choose the artist above."}</FieldError>
                        {mainArtist && (
                            <VideoMemberGroup
                                artist={mainArtist}
                                showHeader={isCollaboration}
                                memberIds={memberIds}
                                videoCountByMemberId={NO_VIDEO_COUNTS}
                                onMemberIdsChange={onMemberIdsChange}
                                // Rarely used, so it shares the row of "select all" instead of taking its own.
                                action={collaborationCheckbox}
                            />
                        )}
                        {collaborationArtists.map((artist) => (
                            <VideoMemberGroup
                                key={artist.id}
                                artist={artist}
                                showHeader
                                memberIds={memberIds}
                                videoCountByMemberId={NO_VIDEO_COUNTS}
                                onMemberIdsChange={onMemberIdsChange}
                                onRemove={() => removeCollaborationArtist(artist)}
                            />
                        ))}
                        {isCollaboration && (
                            <ArtistPicker
                                artists={addableArtists}
                                // Always empty: a chosen artist moves into the list above.
                                artistId={null}
                                label="Add artist to the collaboration"
                                onChange={(id) => setAddedArtistIds((current) => [...current, id])}
                            />
                        )}
                    </FieldSet>
                )}
                {openSection === "status" && (
                    <FieldSet>
                        <FieldLegend className="sr-only">Status</FieldLegend>
                        {/* Chips like the members and keywords; one status is always chosen. */}
                        <ChoiceChips
                            kind="status"
                            options={STATUS_OPTIONS}
                            selected={[status]}
                            onToggle={setStatus}
                        />
                    </FieldSet>
                )}
                {openSection === "rating" && (
                    <FieldSet className="gap-2">
                        <FieldLegend className="sr-only">Rating</FieldLegend>
                        <RatingChoice
                            idPrefix={`overlay-rating-${video?.id ?? "new"}`}
                            value={rating}
                            onValueChange={setRating}
                        />
                    </FieldSet>
                )}
                {openSection === "keywords" && (
                    <FieldSet className="gap-2">
                        <FieldLegend className="sr-only">Keywords</FieldLegend>
                        {keywordNames.length === 0 && <p className="text-sm text-muted-foreground">No keywords yet.</p>}
                        <ChoiceChips
                            kind="keyword"
                            options={keywordNames.map((keyword) => ({ value: keyword, label: keyword }))}
                            selected={videoKeywords}
                            locked={highlightKeywords}
                            onToggle={(keyword) => setVideoKeywords((current) => toggleItem(current, keyword))}
                        />
                        {highlightKeywords.length > 0 && (
                            <FieldDescription>Keywords of highlights are added automatically and can only be changed there.</FieldDescription>
                        )}
                    </FieldSet>
                )}
                {openSection === "description" && (
                    <Field>
                        <FieldLabel htmlFor={descriptionId} className="sr-only">Description</FieldLabel>
                        {/* As high as its text or the YouTube title it shows when empty; it grows a little, then scrolls, to keep the overlay low. */}
                        <DescriptionTextarea
                            id={descriptionId}
                            className="max-h-24 resize-none"
                            maxLength={5000}
                            placeholder={video ? getTitleDescription(video) : undefined}
                            value={description}
                            savedValue={savedDescription}
                            highlightTitle={video ? onlyHighlightTitle(video.highlights) : undefined}
                            onValueChange={setDescription}
                        />
                    </Field>
                )}
            </div>
            <FieldError>{saveError}</FieldError>
        </div>
    );
}
