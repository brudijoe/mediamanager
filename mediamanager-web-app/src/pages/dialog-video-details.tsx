import { useState, type ReactNode, type SubmitEvent } from "react";
import { ExternalLink } from "lucide-react";

import type { VideoDetailsInput, VideoDto } from "@/types/types";
import { useArtists } from "@/hooks/useArtists";
import { useVideos } from "@/hooks/useVideos";
import { countVideosPerMember } from "@/lib/usage-order";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { KeywordCheckboxes } from "@/components/common/keyword-checkboxes";
import { getHighlightKeywords } from "@/lib/video-keywords";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from "@/components/ui/field";
import {
    Dialog,
} from "@/components/ui/dialog";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArtistCombobox } from "@/components/common/artist-combobox";
import { findArtistByChannelName } from "@/lib/artist-by-channel";
import { DatePicker } from "@/components/common/date-picker";
import { WarningAlert } from "@/components/common/warning-alert";
import { VideoMemberGroup } from "./video-member-group";
import { VideoRatingCards } from "./video-rating-cards";

const statusItems = [
    { label: "To-Watch", value: "to-watch" },
    { label: "Watching", value: "watching" },
    { label: "Watched", value: "watched" },
] as const;

type DetailErrors = {
    publishedAt?: string;
    artist?: string;
    members?: string;
    rating?: string;
    description?: string;
};

// Same order as in the form, so the first missing field is the one furthest up.
const fieldOrder = ["publishedAt", "artist", "members", "rating", "description"] as const;

function getDetailErrors({ needsPublishedAt, publishedAt, status, artistId, memberIds, rating, description }: {
    needsPublishedAt: boolean;
    publishedAt: string;
    status: VideoDto["status"];
    artistId: number | null;
    memberIds: number[];
    rating: string;
    description: string;
}): DetailErrors {
    const errors: DetailErrors = {};
    // Without a date the video ends up under "Unknown year".
    if (needsPublishedAt && !publishedAt) {
        errors.publishedAt = "Pick the date the video was published.";
    }
    // A watched video appears in the artist collection, which needs all of these.
    if (status !== "watched") {
        return errors;
    }
    if (artistId === null) {
        errors.artist = "Choose an artist.";
    } else if (memberIds.length === 0) {
        // The members only show up once an artist is chosen.
        errors.members = "Select at least one member.";
    }
    if (rating === "") {
        errors.rating = "Choose a rating.";
    }
    if (!description.trim()) {
        errors.description = "Enter a description.";
    }
    return errors;
}

// Scrolls a missing field into view and puts the cursor into it, so the user sees what is missing.
function focusField(containerId: string) {
    const container = document.getElementById(containerId);
    if (!container) {
        return;
    }
    container.scrollIntoView({ block: "center" });
    const control = container.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([tabindex="-1"]), textarea, button:not([tabindex="-1"]), [tabindex="0"]',
    );
    control?.focus({ preventScroll: true });
}

/** Visible only: screen readers already hear "required" from the control. */
function RequiredHint() {
    return <span aria-hidden="true" className="font-normal text-muted-foreground">(required)</span>;
}

// Same "Channel - Title" text the user sees on the card, so many imported
// videos can be completed without typing a description by hand.
function getTitleDescription(video: VideoDto): string {
    const title = video.title?.trim();
    if (!title) {
        return "";
    }
    const channelName = video.channelName?.trim();
    if (!channelName) {
        return title;
    }
    return `${channelName} - ${title}`;
}

export function DialogVideoDetails({
    video,
    open,
    onOpenChange,
    isPending,
    error,
    initialStatus,
    showStatus = true,
    onSave,
    deleteSection,
}: {
    video: VideoDto;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isPending: boolean;
    error?: string;
    initialStatus?: VideoDto["status"];
    showStatus?: boolean;
    onSave: (details: VideoDetailsInput, onSuccess: () => void) => void;
    /** "Delete video" at the end of the form, like "Delete album" in the album dialog. */
    deleteSection?: ReactNode;
}) {
    const { data: artists = [], isPending: artistsPending, isError: artistsError } = useArtists({ throwOnError: false });
    const { data: videos = [] } = useVideos();
    const videoCountByMemberId = countVideosPerMember(videos);
    const [description, setDescription] = useState(video.description ?? "");
    // Restored when the user unchecks "use title" again.
    const [descriptionBeforeTitle, setDescriptionBeforeTitle] = useState("");
    const titleDescription = getTitleDescription(video);
    const usesTitleDescription = titleDescription !== "" && description === titleDescription;
    const [publishedAt, setPublishedAt] = useState(video.publishedAt ?? "");
    // The backend fetches the date from YouTube; ask for it only when that failed.
    const needsPublishedAt = !video.publishedAt;
    const [rating, setRating] = useState(video.rating?.toString() ?? "");
    const [status, setStatus] = useState<VideoDto["status"]>(initialStatus ?? video.status);
    // undefined until the user picks or removes an artist. Until then the video's own artist
    // is shown, or for a new video the artist whose YouTube channel uploaded it.
    const [pickedArtistId, setPickedArtistId] = useState<number | null | undefined>(undefined);
    const [isCollaboration, setIsCollaboration] = useState(video.isCollaboration);
    const [memberIds, setMemberIds] = useState(video.members.map((member) => member.id));
    // Only keywords set on the video itself are saved; highlight keywords are added on display.
    const highlightKeywords = getHighlightKeywords(video);
    const [keywords, setKeywords] = useState(
        video.keywords.filter((keyword) => !highlightKeywords.includes(keyword)),
    );
    // Artists added to a collaboration in this dialog. Only members are saved,
    // so artists of already selected members are shown automatically as well.
    const [addedArtistIds, setAddedArtistIds] = useState<number[]>([]);
    // Errors appear only after the first save attempt, then update while the user fixes them.
    const [showErrors, setShowErrors] = useState(false);

    let artistIdNumber: number | null = video.artistId ?? findArtistByChannelName(artists, video.channelName)?.id ?? null;
    if (pickedArtistId !== undefined) {
        artistIdNumber = pickedArtistId;
    }
    const selectedArtist = artists.find((artist) => artist.id === artistIdNumber);

    const collaborationArtists = artists.filter((artist) => {
        if (!isCollaboration || artist.id === selectedArtist?.id) {
            return false;
        }
        const wasAdded = addedArtistIds.includes(artist.id);
        const hasSelectedMember = artist.members.some((member) => memberIds.includes(member.id));
        return wasAdded || hasSelectedMember;
    });
    // Artists that can still join the collaboration.
    const addableArtists = artists.filter((artist) => artist.id !== selectedArtist?.id
        && !collaborationArtists.some((added) => added.id === artist.id));

    function removeCollaborationArtist(artistToRemove: (typeof artists)[number]) {
        setAddedArtistIds((current) => current.filter((id) => id !== artistToRemove.id));
        setMemberIds((current) => current.filter((id) =>
            !artistToRemove.members.some((member) => member.id === id),
        ));
    }

    const errors = getDetailErrors({
        needsPublishedAt,
        publishedAt,
        status,
        artistId: artistIdNumber,
        memberIds,
        rating,
        description,
    });
    const visibleErrors: DetailErrors = showErrors ? errors : {};
    const fieldIds = {
        publishedAt: `video-published-at-field-${video.id}`,
        artist: `video-artist-field-${video.id}`,
        members: `video-members-field-${video.id}`,
        rating: `video-rating-field-${video.id}`,
        description: `video-description-field-${video.id}`,
    };

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const firstMissing = fieldOrder.find((field) => errors[field]);
        if (firstMissing) {
            setShowErrors(true);
            focusField(fieldIds[firstMissing]);
            return;
        }

        onSave({
            description: description.trim() || null,
            publishedAt,
            rating: rating === "" ? null : Number(rating),
            status,
            artistId: artistIdNumber,
            isCollaboration,
            memberIds,
            keywords,
        }, () => onOpenChange(false));
    }

    let saveLabel = "Save details";
    if (isPending) saveLabel = "Saving…";
    else if (status === "watched") saveLabel = "Save as watched";
    const isCompletingWatchedVideo = status === "watched" && video.status !== "watched";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <ScrollableDialogContent
                title={isCompletingWatchedVideo ? "Complete watched video details" : "Edit video details"}
                description="Add a description, at least one member, an artist, and a rating so this video appears in the artist collection."
                onSubmit={handleSubmit}
                // The browser would point at the hidden rating input; handleSubmit marks the fields instead.
                noValidate
                footer={
                    <>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending || (status === "watched" && artists.length === 0)}>
                            {saveLabel}
                        </Button>
                    </>
                }
            >
                {showStatus && (
                    <Field>
                        <FieldLabel htmlFor={`video-status-${video.id}`}>Status</FieldLabel>
                        <Select
                            items={statusItems}
                            value={status}
                            onValueChange={(value) => {
                                const selectedStatus = statusItems.find((item) => item.value === value);
                                if (selectedStatus) {
                                    setStatus(selectedStatus.value);
                                }
                            }}
                        >
                            <SelectTrigger id={`video-status-${video.id}`} className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    <SelectLabel>Status</SelectLabel>
                                    {statusItems.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                )}
                {needsPublishedAt && (
                    <Field id={fieldIds.publishedAt}>
                        <FieldLabel htmlFor={`video-published-at-${video.id}`}>
                            Published on <RequiredHint />
                        </FieldLabel>
                        <DatePicker
                            id={`video-published-at-${video.id}`}
                            value={publishedAt}
                            onValueChange={setPublishedAt}
                            invalid={Boolean(visibleErrors.publishedAt)}
                        />
                        <FieldError>{visibleErrors.publishedAt}</FieldError>
                        {/* Inside the field, so it reads as part of the date and not of the status above. */}
                        {!publishedAt && (
                            <WarningAlert
                                title="YouTube did not provide a publication date."
                                action={
                                    // A real link (not a Button with an <a>), so it keeps the link role.
                                    <a
                                        href={video.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={buttonVariants({ variant: "outline", size: "sm" })}
                                    >
                                        <ExternalLink aria-hidden="true" />
                                        Open on YouTube
                                    </a>
                                }
                            >
                                Look it up on the video page.
                            </WarningAlert>
                        )}
                    </Field>
                )}
                <Field id={fieldIds.artist}>
                    <FieldLabel htmlFor={`video-artist-${video.id}`}>
                        Artist {status === "watched" && <RequiredHint />}
                    </FieldLabel>
                    <ArtistCombobox
                        id={`video-artist-${video.id}`}
                        artists={artists}
                        value={artistIdNumber}
                        onValueChange={(value) => {
                            setPickedArtistId(value);
                            setMemberIds([]);
                        }}
                        disabled={artistsPending}
                        required={status === "watched"}
                        invalid={Boolean(visibleErrors.artist)}
                        clearable
                    />
                    <FieldError>{visibleErrors.artist}</FieldError>
                </Field>
                {artistsError && <FieldError>Artists could not be loaded.</FieldError>}
                <Field orientation="horizontal" className="items-center gap-2">
                    <Checkbox
                        id={`video-collaboration-${video.id}`}
                        checked={isCollaboration}
                        onCheckedChange={(collaborationEnabled) => {
                            setIsCollaboration(collaborationEnabled);
                            if (!collaborationEnabled) {
                                setAddedArtistIds([]);
                                setMemberIds((current) => current.filter((id) =>
                                    selectedArtist?.members.some((member) => member.id === id),
                                ));
                            }
                        }}
                    />
                    <FieldLabel
                        htmlFor={`video-collaboration-${video.id}`}
                        className="font-normal"
                    >
                        Crossover / collaboration
                    </FieldLabel>
                </Field>
                {selectedArtist && (
                    <FieldSet id={fieldIds.members} className="gap-3">
                        <FieldLegend variant="label">
                            Members in the video {status === "watched" && <RequiredHint />}
                        </FieldLegend>
                        <VideoMemberGroup
                            videoId={video.id}
                            artist={selectedArtist}
                            showHeader={isCollaboration}
                            memberIds={memberIds}
                            videoCountByMemberId={videoCountByMemberId}
                            onMemberIdsChange={setMemberIds}
                        />
                        {collaborationArtists.map((artist) => (
                            <VideoMemberGroup
                                key={artist.id}
                                videoId={video.id}
                                artist={artist}
                                showHeader
                                memberIds={memberIds}
                                videoCountByMemberId={videoCountByMemberId}
                                onMemberIdsChange={setMemberIds}
                                onRemove={() => removeCollaborationArtist(artist)}
                            />
                        ))}
                        <FieldError>{visibleErrors.members}</FieldError>
                        {isCollaboration && (
                            <Field>
                                <FieldLabel htmlFor={`video-add-artist-${video.id}`}>
                                    Add artist to the collaboration
                                </FieldLabel>
                                <ArtistCombobox
                                    id={`video-add-artist-${video.id}`}
                                    artists={addableArtists}
                                    // Always empty: a chosen artist moves into the list above.
                                    value={null}
                                    onValueChange={(value) => {
                                        if (value !== null) {
                                            setAddedArtistIds((current) => [...current, value]);
                                        }
                                    }}
                                    placeholder="Add artist"
                                />
                            </Field>
                        )}
                    </FieldSet>
                )}
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Keywords</FieldLegend>
                    <KeywordCheckboxes
                        idPrefix={`video-keyword-${video.id}`}
                        selected={keywords}
                        onChange={setKeywords}
                        lockedKeywords={highlightKeywords}
                    />
                    {highlightKeywords.length > 0 && (
                        <FieldDescription>
                            Keywords of highlights are added automatically and can only be changed there.
                        </FieldDescription>
                    )}
                </FieldSet>
                <FieldSet id={fieldIds.rating} className="gap-2">
                    <FieldLegend variant="label">
                        Rating {status === "watched" && <RequiredHint />}
                    </FieldLegend>
                    <VideoRatingCards
                        idPrefix={`video-rating-${video.id}`}
                        value={rating}
                        onValueChange={setRating}
                        required={status === "watched"}
                        invalid={Boolean(visibleErrors.rating)}
                    />
                    <FieldError>{visibleErrors.rating}</FieldError>
                </FieldSet>
                <Field id={fieldIds.description}>
                    <FieldLabel htmlFor={`video-description-${video.id}`}>
                        Description {status === "watched" && <RequiredHint />}
                    </FieldLabel>
                    <Textarea
                        id={`video-description-${video.id}`}
                        required={status === "watched"}
                        maxLength={5000}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        aria-invalid={Boolean(visibleErrors.description) || undefined}
                        className="resize-y"
                    />
                    <FieldError>{visibleErrors.description}</FieldError>
                </Field>
                <Field orientation="horizontal" className="items-start gap-2">
                    <Checkbox
                        id={`video-use-title-${video.id}`}
                        checked={usesTitleDescription}
                        disabled={titleDescription === ""}
                        onCheckedChange={(checked) => {
                            if (checked) {
                                setDescriptionBeforeTitle(description);
                                setDescription(titleDescription);
                            } else {
                                setDescription(descriptionBeforeTitle);
                            }
                        }}
                    />
                    <FieldLabel
                        htmlFor={`video-use-title-${video.id}`}
                        className="min-w-0 font-normal break-words"
                    >
                        Use channel and title as description
                    </FieldLabel>
                </Field>
                <FieldError>{error}</FieldError>
                {deleteSection}
            </ScrollableDialogContent>
        </Dialog>
    );
}
