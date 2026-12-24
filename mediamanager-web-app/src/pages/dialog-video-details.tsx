import { useState, type SubmitEvent } from "react";
import { PendingLabel } from "@/components/common/pending-label";
import { ExternalLink } from "lucide-react";

import { AlreadyAddedError } from "@/api/api-error";
import type { VideoDetailsInput, VideoDto } from "@/types/types";
import { useArtists } from "@/hooks/useArtists";
import { useCreateEntertainmentChannel } from "@/hooks/useEntertainment";
import { useVideos } from "@/hooks/useVideos";
import { countVideosPerMember } from "@/lib/usage-order";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { KeywordChips } from "@/components/common/keyword-chips";
import { getHighlightKeywords } from "@/lib/video-keywords";
import { onlyHighlightTitle } from "@/routes/artists/components/videos/highlight-label";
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
import { DescriptionTextarea } from "@/components/common/description-textarea";
import { ArtistCombobox } from "@/components/common/artist-combobox";
import { findArtistByChannelName } from "@/lib/artist-by-channel";
import { DatePicker } from "@/components/common/date-picker";
import { WarningAlert } from "@/components/common/warning-alert";
import { VideoMemberGroup } from "./video-member-group";
import { VideoSectionField, type VideoSection } from "./video-section-field";
import { RatingChoice } from "@/components/common/rating-choice";
import { DETAIL_FIELD_ORDER, getDetailErrors, getSavedDescription, getTitleDescription, type DetailErrors } from "@/lib/video-details";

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

export function DialogVideoDetails({
    video,
    open,
    onOpenChange,
    isPending,
    error,
    saveStatus,
    onSave,
}: {
    video: VideoDto;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isPending: boolean;
    error?: string;
    /** Status to save with the details, e.g. "watched" when it was picked in a status select. Default: unchanged. */
    saveStatus?: VideoDto["status"];
    onSave: (details: VideoDetailsInput, onSuccess: () => void) => void;
}) {
    const { data: artists = [], isPending: artistsPending, isError: artistsError } = useArtists({ throwOnError: false });
    const { data: videos = [] } = useVideos();
    const videoCountByMemberId = countVideosPerMember(videos);
    const [description, setDescription] = useState(getSavedDescription(video));
    const [publishedAt, setPublishedAt] = useState(video.publishedAt ?? "");
    // The backend fetches the date from YouTube; ask for it only when that failed.
    const needsPublishedAt = !video.publishedAt;
    const [rating, setRating] = useState({ rating: video.rating, skipped: video.skipped });
    // No status field here: the status select on the card or page picks it before the dialog opens.
    const status = saveStatus ?? video.status;
    const [section, setSection] = useState<VideoSection>("artists");
    const addChannel = useCreateEntertainmentChannel();
    // Recognized by its channel, or chosen here for a channel that is not in Entertainment yet.
    const channelInEntertainment = video.entertainmentChannelId !== null;
    const belongsToEntertainment = channelInEntertainment || section === "entertainment";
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
        artistOptional: belongsToEntertainment,
    });
    const artistRequired = status === "watched" && !belongsToEntertainment;
    const visibleErrors: DetailErrors = showErrors ? errors : {};
    const fieldIds = {
        publishedAt: `video-published-at-field-${video.id}`,
        artist: `video-artist-field-${video.id}`,
    };

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const firstMissing = DETAIL_FIELD_ORDER.find((field) => errors[field]);
        if (firstMissing) {
            setShowErrors(true);
            focusField(fieldIds[firstMissing]);
            return;
        }

        if (!belongsToEntertainment || channelInEntertainment) {
            saveVideo();
            return;
        }
        // The channel first: without it the backend rejects a watched video that has no artist.
        addChannel.mutate(`https://www.youtube.com/channel/${video.channelId}`, {
            onSuccess: saveVideo,
            onError: (addError) => {
                // Added in the meantime, e.g. in another tab: that is all the video needs.
                if (addError instanceof AlreadyAddedError) {
                    saveVideo();
                }
            },
        });
    }

    function saveVideo() {
        onSave({
            description: description.trim() || null,
            publishedAt,
            rating: rating.rating,
            skipped: rating.skipped,
            status,
            artistId: artistIdNumber,
            isCollaboration,
            memberIds,
            keywords,
        }, () => onOpenChange(false));
    }

    let dialogDescription = "Add an artist and a description so this video appears in the artist collection.";
    if (belongsToEntertainment) {
        dialogDescription = "Add an artist only when idols appear in this video.";
    }
    let saveError = error;
    if (addChannel.error && !(addChannel.error instanceof AlreadyAddedError)) {
        saveError = addChannel.error.message;
    }
    const isSaving = isPending || addChannel.isPending;
    const isCompletingWatchedVideo = status === "watched" && video.status !== "watched";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <ScrollableDialogContent
                title={isCompletingWatchedVideo ? "Complete watched video details" : "Edit video details"}
                description={dialogDescription}
                onSubmit={handleSubmit}
                // The artist is a combobox the browser cannot check; handleSubmit marks the fields instead.
                noValidate
                // Without an artist there are no members, and the fixed height would stay half empty.
                fitContent
                footer={
                    <>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSaving || (artistRequired && artists.length === 0)}>
                            <PendingLabel pending={isSaving} label="Save video" pendingLabel="Saving…" />
                        </Button>
                    </>
                }
            >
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
                        {/* Inside the field, so it reads as part of the date. */}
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
                <VideoSectionField
                    video={video}
                    value={section}
                    onValueChange={(nextSection) => {
                        setSection(nextSection);
                        // The error was about adding the channel.
                        addChannel.reset();
                    }}
                />
                <Field id={fieldIds.artist}>
                    <FieldLabel htmlFor={`video-artist-${video.id}`}>
                        Artist {artistRequired && <RequiredHint />}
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
                        required={artistRequired}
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
                    <FieldSet className="gap-3">
                        <FieldLegend variant="label">Members in the video</FieldLegend>
                        <VideoMemberGroup
                            artist={selectedArtist}
                            showHeader={isCollaboration}
                            memberIds={memberIds}
                            videoCountByMemberId={videoCountByMemberId}
                            onMemberIdsChange={setMemberIds}
                        />
                        {collaborationArtists.map((artist) => (
                            <VideoMemberGroup
                                key={artist.id}
                                artist={artist}
                                showHeader
                                memberIds={memberIds}
                                videoCountByMemberId={videoCountByMemberId}
                                onMemberIdsChange={setMemberIds}
                                onRemove={() => removeCollaborationArtist(artist)}
                            />
                        ))}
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
                {/* Rating before keywords: keywords and description describe the video together,
                    like in the highlight dialog, so they stay next to each other. */}
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Rating</FieldLegend>
                    <RatingChoice
                        idPrefix={`video-rating-${video.id}`}
                        value={rating}
                        onValueChange={setRating}
                    />
                </FieldSet>
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Keywords</FieldLegend>
                    <KeywordChips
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
                <Field>
                    <FieldLabel htmlFor={`video-description-${video.id}`}>Description</FieldLabel>
                    {/* Empty shows the YouTube title, which the placeholder names. */}
                    <DescriptionTextarea
                        id={`video-description-${video.id}`}
                        maxLength={5000}
                        placeholder={getTitleDescription(video)}
                        value={description}
                        savedValue={getSavedDescription(video)}
                        highlightTitle={onlyHighlightTitle(video.highlights)}
                        onValueChange={setDescription}
                        className="resize-y"
                    />
                </Field>
                <FieldError>{saveError}</FieldError>
            </ScrollableDialogContent>
        </Dialog>
    );
}
