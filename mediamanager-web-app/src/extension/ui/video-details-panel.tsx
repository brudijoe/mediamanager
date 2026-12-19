import { useId, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { ExternalLink } from "lucide-react";
import { CheckboxGrid } from "@/components/common/checkbox-grid";
import { PendingLabel } from "@/components/common/pending-label";
import { RatingBadge } from "@/components/common/rating-badge";
import { WarningAlert } from "@/components/common/warning-alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getHighlightKeywords } from "@/lib/video-keywords";
import { DETAIL_FIELD_ORDER, getDetailErrors, getInitialDescription, type DetailErrors } from "@/lib/video-details";
import { VideoMemberGroup } from "@/pages/video-member-group";
import { VideoRatingChoice } from "@/pages/video-rating-choice";
import type { EditedDetails } from "../lib/save-details";
import { toggleItem } from "../lib/scenes";
import type { Artist, Video } from "../lib/types";
import { ArtistPicker } from "./artist-picker";
import { DetailSection } from "./detail-section";

type Status = EditedDetails["status"];

const STATUS_OPTIONS: { value: Status; label: string }[] = [
    { value: "to-watch", label: "To-Watch" },
    { value: "watching", label: "Watching" },
    { value: "watched", label: "Watched" },
];

type Section = "members" | "status" | "rating" | "keywords" | "description";

// The overlay has no counts of videos per member, so members keep the artist's order.
const NO_VIDEO_COUNTS = new Map<number, number>();

type VideoDetailsPanelProps = {
    /** Null when the video is not in Mediamanager yet; saving adds it. */
    video: Video | null;
    artists: Artist[];
    /** The video's artist, or the one chosen above the panel. */
    artistId: number | null;
    /** All keywords of Mediamanager. */
    keywords: string[];
    /** The members in the video; the scenes offer only these. */
    memberIds: number[];
    onMemberIdsChange: (memberIds: number[]) => void;
    /** The video's page in Mediamanager, where a missing date is added. */
    videoPageUrl: string | null;
    onSave: (details: EditedDetails) => Promise<void>;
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

/** A short text for a closed section; "None" says that nothing is set yet. */
function listSummary(items: string[]): string {
    if (items.length === 0) {
        return "None";
    }
    return items.join(", ");
}

/**
 * The video's details, like the app's details dialog: members (also of a
 * collaboration), status, rating, keywords and description. Every detail
 * folds into one row; only the members start open, because they are what
 * the scenes need. The date comes from YouTube; when it is missing, the page
 * in Mediamanager adds it (no date picker here: its popup would open outside
 * the overlay).
 */
export function VideoDetailsPanel({
    video, artists, artistId, keywords, memberIds, onMemberIdsChange, videoPageUrl, onSave,
}: VideoDetailsPanelProps) {
    const descriptionId = useId();
    const collaborationId = useId();
    const [openSections, setOpenSections] = useState<Section[]>(["members"]);
    const [status, setStatus] = useState<Status>(video?.status ?? "watching");
    const [rating, setRating] = useState(video?.rating?.toString() ?? "");
    // "Channel - Title" until the user types their own.
    const [description, setDescription] = useState(video ? getInitialDescription(video) : "");
    const [isCollaboration, setIsCollaboration] = useState(video?.isCollaboration ?? false);
    // Artists added to the collaboration here; artists of chosen members are shown anyway.
    const [addedArtistIds, setAddedArtistIds] = useState<number[]>([]);
    // Only keywords set on the video itself are saved; highlight keywords are added on display.
    const highlightKeywords = video ? getHighlightKeywords(video) : [];
    const [videoKeywords, setVideoKeywords] = useState(
        (video?.keywords ?? []).filter((keyword) => !highlightKeywords.includes(keyword)),
    );
    const [showErrors, setShowErrors] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    // The artist is chosen above the panel; its error shows with the members.
    const membersField = useRef<HTMLDivElement>(null);
    const publishedAtField = useRef<HTMLDivElement>(null);
    const ratingField = useRef<HTMLDivElement>(null);
    const descriptionField = useRef<HTMLDivElement>(null);
    // The section that holds each required field, opened when the field is missing.
    const sectionOfField: Record<keyof DetailErrors, Section | null> = {
        publishedAt: null,
        artist: "members",
        members: "members",
        rating: "rating",
        description: "description",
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
    const chosenMemberNames = artists
        .flatMap((artist) => artist.members)
        .filter((member, index, all) => memberIds.includes(member.id) && all.findIndex((other) => other.id === member.id) === index)
        .map((member) => member.name);

    const required = status === "watched";
    const errors = getDetailErrors({ needsPublishedAt: false, publishedAt: "", status, artistId, memberIds, rating, description });
    const visibleErrors: DetailErrors = showErrors ? errors : {};

    function sectionProps(section: Section) {
        return {
            open: openSections.includes(section),
            onOpenChange: (open: boolean) => setOpenSections((current) => {
                if (open) {
                    return [...current, section];
                }
                return current.filter((name) => name !== section);
            }),
        };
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

    async function save() {
        const firstMissing = DETAIL_FIELD_ORDER.find((field) => errors[field]);
        if (firstMissing) {
            const missingSections = DETAIL_FIELD_ORDER
                .filter((field) => errors[field])
                .map((field) => sectionOfField[field])
                .filter((section) => section !== null);
            // Open the sections at once, so the focus can move into the first missing field.
            flushSync(() => {
                setShowErrors(true);
                setOpenSections((current) => [...new Set([...current, ...missingSections])]);
            });
            const fields = {
                publishedAt: publishedAtField,
                artist: membersField,
                members: membersField,
                rating: ratingField,
                description: descriptionField,
            };
            focusField(fields[firstMissing]);
            return;
        }
        setSaving(true);
        setSaveError(null);
        try {
            await onSave({
                status,
                rating: rating === "" ? null : Number(rating),
                description: description.trim() || null,
                artistId,
                isCollaboration,
                memberIds,
                keywords: videoKeywords,
            });
        } catch (error) {
            setSaveError(errorText(error));
        } finally {
            setSaving(false);
        }
    }

    let saveLabel = "Save details";
    if (status === "watched") {
        saveLabel = "Save as watched";
    }
    let ratingSummary = <>Not rated</>;
    if (rating !== "") {
        ratingSummary = <RatingBadge rating={Number(rating)} />;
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

            <DetailSection
                title="Members in the video"
                summary={listSummary(chosenMemberNames)}
                required={required}
                contentRef={membersField}
                {...sectionProps("members")}
            >
                <FieldSet className="gap-3">
                    <FieldLegend className="sr-only">Members in the video</FieldLegend>
                    <FieldError>{visibleErrors.artist && "Choose the artist above."}</FieldError>
                    {mainArtist && (
                        <VideoMemberGroup
                            videoId={video?.id ?? 0}
                            artist={mainArtist}
                            showHeader={isCollaboration}
                            memberIds={memberIds}
                            videoCountByMemberId={NO_VIDEO_COUNTS}
                            onMemberIdsChange={onMemberIdsChange}
                        />
                    )}
                    {collaborationArtists.map((artist) => (
                        <VideoMemberGroup
                            key={artist.id}
                            videoId={video?.id ?? 0}
                            artist={artist}
                            showHeader
                            memberIds={memberIds}
                            videoCountByMemberId={NO_VIDEO_COUNTS}
                            onMemberIdsChange={onMemberIdsChange}
                            onRemove={() => removeCollaborationArtist(artist)}
                        />
                    ))}
                    <FieldError>{visibleErrors.members}</FieldError>
                    <Field orientation="horizontal" className="items-center gap-2">
                        <Checkbox id={collaborationId} checked={isCollaboration} onCheckedChange={changeCollaboration} />
                        <FieldLabel htmlFor={collaborationId} className="font-normal">Crossover / collaboration</FieldLabel>
                    </Field>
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
            </DetailSection>

            <DetailSection
                title="Status"
                summary={STATUS_OPTIONS.find((option) => option.value === status)?.label}
                {...sectionProps("status")}
            >
                <FieldSet>
                    <FieldLegend className="sr-only">Status</FieldLegend>
                    <div className="flex flex-wrap gap-1.5">
                        {STATUS_OPTIONS.map((option) => (
                            <Button
                                key={option.value}
                                type="button"
                                size="sm"
                                variant={status === option.value ? "default" : "outline"}
                                aria-pressed={status === option.value}
                                onClick={() => setStatus(option.value)}
                            >
                                {option.label}
                            </Button>
                        ))}
                    </div>
                </FieldSet>
            </DetailSection>

            {/* Rating before keywords, like in the app: keywords and description describe the video together. */}
            <DetailSection title="Rating" summary={ratingSummary} required={required} contentRef={ratingField} {...sectionProps("rating")}>
                <FieldSet className="gap-2">
                    <FieldLegend className="sr-only">Rating</FieldLegend>
                    <VideoRatingChoice
                        idPrefix={`overlay-rating-${video?.id ?? "new"}`}
                        value={rating}
                        onValueChange={setRating}
                        required={required}
                        invalid={Boolean(visibleErrors.rating)}
                    />
                    <FieldError>{visibleErrors.rating}</FieldError>
                </FieldSet>
            </DetailSection>

            <DetailSection
                title="Keywords"
                summary={listSummary([...highlightKeywords, ...videoKeywords])}
                {...sectionProps("keywords")}
            >
                <FieldSet className="gap-2">
                    <FieldLegend className="sr-only">Keywords</FieldLegend>
                    {keywords.length === 0 && <p className="text-sm text-muted-foreground">No keywords yet.</p>}
                    <CheckboxGrid
                        options={keywords.map((keyword) => ({ value: keyword, label: keyword }))}
                        selected={videoKeywords}
                        locked={highlightKeywords}
                        onToggle={(keyword) => setVideoKeywords((current) => toggleItem(current, keyword))}
                    />
                    {highlightKeywords.length > 0 && (
                        <FieldDescription>Keywords of highlights are added automatically and can only be changed there.</FieldDescription>
                    )}
                </FieldSet>
            </DetailSection>

            {/* Save sits right of the description row: the row has room for it, and the panel saves a line. */}
            <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                    <DetailSection
                        title="Description"
                        summary={description.trim() || "None"}
                        required={required}
                        contentRef={descriptionField}
                        {...sectionProps("description")}
                    >
                        <Field>
                            <FieldLabel htmlFor={descriptionId} className="sr-only">Description</FieldLabel>
                            {/* One line instead of the app's text area: a short note is enough while watching. */}
                            <Input
                                id={descriptionId}
                                required={required}
                                maxLength={5000}
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                                aria-invalid={Boolean(visibleErrors.description) || undefined}
                            />
                            <FieldError>{visibleErrors.description}</FieldError>
                        </Field>
                    </DetailSection>
                </div>
                <Button type="button" size="sm" className="shrink-0" disabled={saving} onClick={() => void save()}>
                    <PendingLabel pending={saving} label={saveLabel} pendingLabel="Saving…" />
                </Button>
            </div>
            <FieldError>{saveError}</FieldError>
        </div>
    );
}
