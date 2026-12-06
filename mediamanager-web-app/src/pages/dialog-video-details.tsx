import { useState, type FormEvent } from "react";

import type { LinkDetailsInput, LinkDto } from "@/types/types";
import { useArtists } from "@/hooks/useArtists";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { VideoMemberGroup } from "./video-member-group";

const ratingOptions = [
    { value: 7, label: "Gut" },
    { value: 8, label: "Sehr gut" },
    { value: 9, label: "Perfekt" },
    { value: 10, label: "Meisterwerk" },
] as const;

const statusItems = [
    { label: "To-Watch", value: "to-watch" },
    { label: "Watching", value: "watching" },
    { label: "Watched", value: "watched" },
] as const;

const videoKeywords: LinkDto["keywords"] = [
    "funny",
    "flirting",
    "cute",
    "kissing",
    "sexy",
    "sad",
    "crying",
    "cool",
    "dramatic",
    "teasing",
    "mocking",
];

// Same "Channel - Title" text the user sees on the card, so many imported
// videos can be completed without typing a description by hand.
function getTitleDescription(link: LinkDto): string {
    const title = link.title?.trim();
    if (!title) {
        return "";
    }
    const channelName = link.channelName?.trim();
    if (!channelName) {
        return title;
    }
    return `${channelName} - ${title}`;
}

export function DialogVideoDetails({
    link,
    open,
    onOpenChange,
    isPending,
    error,
    initialStatus,
    showStatus = true,
    onSave,
}: {
    link: LinkDto;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isPending: boolean;
    error?: string;
    initialStatus?: LinkDto["status"];
    showStatus?: boolean;
    onSave: (details: LinkDetailsInput, onSuccess: () => void) => void;
}) {
    const { data: artists = [], isPending: artistsPending, isError: artistsError } = useArtists();
    const [description, setDescription] = useState(link.description ?? "");
    // Restored when the user unchecks "use title" again.
    const [descriptionBeforeTitle, setDescriptionBeforeTitle] = useState("");
    const titleDescription = getTitleDescription(link);
    const usesTitleDescription = titleDescription !== "" && description === titleDescription;
    const [publishedAt, setPublishedAt] = useState(link.publishedAt ?? "");
    // The backend fetches the date from YouTube; ask for it only when that failed.
    const needsPublishedAt = !link.publishedAt;
    const [rating, setRating] = useState(link.rating?.toString() ?? "");
    const [status, setStatus] = useState<LinkDto["status"]>(initialStatus ?? link.status);
    const [artistId, setArtistId] = useState(link.artistId?.toString() ?? "");
    const [isCollaboration, setIsCollaboration] = useState(link.isCollaboration);
    const [memberIds, setMemberIds] = useState(link.members.map((member) => member.id));
    const [keywords, setKeywords] = useState(link.keywords);
    // Artists added to a collaboration in this dialog. Only members are saved,
    // so artists of already selected members are shown automatically as well.
    const [addedArtistIds, setAddedArtistIds] = useState<number[]>([]);
    const [validationError, setValidationError] = useState("");

    const selectedArtist = artists.find((artist) => artist.id === Number(artistId));
    const artistItems = [
        { label: "Select an artist", value: null },
        ...artists.map((artist) => ({
            label: `${artist.name}${artist.genre ? ` · ${artist.genre}` : ""}`,
            value: String(artist.id),
        })),
    ];

    const collaborationArtists = artists.filter((artist) => {
        if (!isCollaboration || artist.id === selectedArtist?.id) {
            return false;
        }
        const wasAdded = addedArtistIds.includes(artist.id);
        const hasSelectedMember = artist.members.some((member) => memberIds.includes(member.id));
        return wasAdded || hasSelectedMember;
    });
    const addArtistItems = [
        { label: "Add artist", value: null },
        ...artists
            .filter((artist) => artist.id !== selectedArtist?.id
                && !collaborationArtists.some((added) => added.id === artist.id))
            .map((artist) => ({ label: artist.name, value: String(artist.id) })),
    ];

    function removeCollaborationArtist(artistToRemove: (typeof artists)[number]) {
        setAddedArtistIds((current) => current.filter((id) => id !== artistToRemove.id));
        setMemberIds((current) => current.filter((id) =>
            !artistToRemove.members.some((member) => member.id === id),
        ));
        setValidationError("");
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const numericRating = rating === "" ? null : Number(rating);
        // Without a date the video ends up under "Unknown year".
        if (needsPublishedAt && !publishedAt) {
            setValidationError("A publication date is required.");
            return;
        }
        if (status === "watched" && numericRating === null) {
            setValidationError("A rating is required when a video is marked as watched.");
            return;
        }
        if (status === "watched" && !artistId) {
            setValidationError("An artist is required when a video is marked as watched.");
            return;
        }
        if (status === "watched" && !description.trim()) {
            setValidationError("A description is required when a video is marked as watched.");
            return;
        }
        if (status === "watched" && memberIds.length === 0) {
            setValidationError("Select at least one member when a video is marked as watched.");
            return;
        }

        onSave({
            description: description.trim() || null,
            publishedAt,
            rating: numericRating,
            status,
            artistId: artistId ? Number(artistId) : null,
            isCollaboration,
            memberIds,
            keywords,
        }, () => onOpenChange(false));
    }

    let saveLabel = "Save details";
    if (isPending) saveLabel = "Saving…";
    else if (status === "watched") saveLabel = "Save as watched";
    const isCompletingWatchedVideo = status === "watched" && link.status !== "watched";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="h-[min(90dvh,48rem)] max-h-[calc(100dvh-2rem)] grid-rows-[minmax(0,1fr)] overflow-hidden sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0">
                    <DialogHeader className="pb-4">
                        <DialogTitle>{isCompletingWatchedVideo ? "Complete watched video details" : "Edit video details"}</DialogTitle>
                        <DialogDescription>
                            Add a description, at least one member, an artist, and a rating so this video appears in the artist collection.
                        </DialogDescription>
                    </DialogHeader>
                    <ScrollArea className="min-h-0">
                        <div className="grid gap-4 pr-3 pb-1">
                            {showStatus && (
                                <Field>
                                    <FieldLabel htmlFor={`video-status-${link.id}`}>Status</FieldLabel>
                                    <Select
                                        items={statusItems}
                                        value={status}
                                        onValueChange={(value) => {
                                            const selectedStatus = statusItems.find((item) => item.value === value);
                                            if (selectedStatus) {
                                                setStatus(selectedStatus.value);
                                                setValidationError("");
                                            }
                                        }}
                                    >
                                        <SelectTrigger id={`video-status-${link.id}`} className="h-10 w-full">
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
                                <Field>
                                    <FieldLabel htmlFor={`video-published-at-${link.id}`}>Published on</FieldLabel>
                                    <Input
                                        id={`video-published-at-${link.id}`}
                                        type="date"
                                        required
                                        value={publishedAt}
                                        onChange={(event) => {
                                            setPublishedAt(event.target.value);
                                            setValidationError("");
                                        }}
                                        className="h-10"
                                    />
                                    <FieldDescription>YouTube did not provide a publication date.</FieldDescription>
                                </Field>
                            )}
                            <Field>
                                <FieldLabel htmlFor={`video-artist-${link.id}`}>Artist</FieldLabel>
                                <Select
                                    items={artistItems}
                                    value={artistId || null}
                                    onValueChange={(value) => {
                                        setArtistId(value ?? "");
                                        setMemberIds([]);
                                        setValidationError("");
                                    }}
                                    disabled={artistsPending}
                                >
                                    <SelectTrigger
                                        id={`video-artist-${link.id}`}
                                        className="h-10 w-full"
                                        aria-required={status === "watched"}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false}>
                                        <SelectGroup>
                                            <SelectLabel>Artists</SelectLabel>
                                            {artistItems.map((item) => (
                                                <SelectItem key={item.value ?? "empty"} value={item.value}>
                                                    {item.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </Field>
                            {artistsError && <p role="alert" className="text-sm text-destructive">Artists could not be loaded.</p>}
                            <Field orientation="horizontal" className="items-center gap-2">
                                <Checkbox
                                    id={`video-collaboration-${link.id}`}
                                    checked={isCollaboration}
                                    onCheckedChange={(collaborationEnabled) => {
                                        setIsCollaboration(collaborationEnabled);
                                        if (!collaborationEnabled) {
                                            setAddedArtistIds([]);
                                            setMemberIds((current) => current.filter((id) =>
                                                selectedArtist?.members.some((member) => member.id === id),
                                            ));
                                        }
                                        setValidationError("");
                                    }}
                                />
                                <FieldLabel
                                    htmlFor={`video-collaboration-${link.id}`}
                                    className="font-normal"
                                >
                                    Crossover / collaboration
                                </FieldLabel>
                            </Field>
                            {selectedArtist && (
                                <FieldSet className="gap-3">
                                    <FieldLegend variant="label">
                                        Members in the video{status === "watched" ? " (required)" : " (optional)"}
                                    </FieldLegend>
                                    <VideoMemberGroup
                                        linkId={link.id}
                                        artist={selectedArtist}
                                        showHeader={isCollaboration}
                                        memberIds={memberIds}
                                        onMemberIdsChange={(ids) => {
                                            setMemberIds(ids);
                                            setValidationError("");
                                        }}
                                    />
                                    {collaborationArtists.map((artist) => (
                                        <VideoMemberGroup
                                            key={artist.id}
                                            linkId={link.id}
                                            artist={artist}
                                            showHeader
                                            memberIds={memberIds}
                                            onMemberIdsChange={(ids) => {
                                                setMemberIds(ids);
                                                setValidationError("");
                                            }}
                                            onRemove={() => removeCollaborationArtist(artist)}
                                        />
                                    ))}
                                    {isCollaboration && (
                                        <Field>
                                            <FieldLabel htmlFor={`video-add-artist-${link.id}`}>
                                                Add artist to the collaboration
                                            </FieldLabel>
                                            <Select
                                                items={addArtistItems}
                                                value={null}
                                                onValueChange={(value) => {
                                                    if (value) {
                                                        setAddedArtistIds((current) => [...current, Number(value)]);
                                                    }
                                                }}
                                            >
                                                <SelectTrigger id={`video-add-artist-${link.id}`} className="h-10 w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent alignItemWithTrigger={false}>
                                                    <SelectGroup>
                                                        <SelectLabel>Artists</SelectLabel>
                                                        {addArtistItems.map((item) => (
                                                            <SelectItem key={item.value ?? "empty"} value={item.value}>
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </Field>
                                    )}
                                </FieldSet>
                            )}
                            <FieldSet className="gap-2">
                                <FieldLegend variant="label">Keywords</FieldLegend>
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    {videoKeywords.map((keyword) => (
                                        <Field key={keyword} orientation="horizontal" className="items-center gap-2">
                                            <Checkbox
                                                id={`video-keyword-${link.id}-${keyword}`}
                                                checked={keywords.includes(keyword)}
                                                onCheckedChange={(checked) => {
                                                    setKeywords((current) => checked
                                                        ? [...current, keyword]
                                                        : current.filter((value) => value !== keyword));
                                                }}
                                            />
                                            <FieldLabel
                                                htmlFor={`video-keyword-${link.id}-${keyword}`}
                                                className="font-normal"
                                            >
                                                {keyword}
                                            </FieldLabel>
                                        </Field>
                                    ))}
                                </div>
                            </FieldSet>
                            <FieldSet className="gap-2">
                                <FieldLegend variant="label">Rating</FieldLegend>
                                <RadioGroup
                                    name={`video-rating-${link.id}`}
                                    aria-label="Rating"
                                    value={rating}
                                    required={status === "watched"}
                                    onValueChange={(value) => {
                                        setRating(value);
                                        setValidationError("");
                                    }}
                                    className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                                >
                                    {ratingOptions.map((option) => (
                                        <RadioGroupItem
                                            key={option.value}
                                            value={String(option.value)}
                                            aria-label={`${option.value}/10 ${option.label}`}
                                            className="h-auto min-h-[4.25rem] w-full cursor-pointer justify-start gap-2 rounded-lg border p-3 text-left text-sm text-foreground hover:bg-muted/30 data-checked:border-primary data-checked:bg-primary/5"
                                        >
                                            <span>
                                                <span className="block font-medium">{option.value}/10</span>
                                                <span className="block text-muted-foreground">{option.label}</span>
                                            </span>
                                        </RadioGroupItem>
                                    ))}
                                </RadioGroup>
                            </FieldSet>
                            <Field>
                                <FieldLabel htmlFor={`video-description-${link.id}`}>Description</FieldLabel>
                                <Textarea
                                    id={`video-description-${link.id}`}
                                    required={status === "watched"}
                                    maxLength={5000}
                                    rows={4}
                                    value={description}
                                    onChange={(event) => {
                                        setDescription(event.target.value);
                                        setValidationError("");
                                    }}
                                    className="resize-y"
                                />
                            </Field>
                            <Field orientation="horizontal" className="items-start gap-2">
                                <Checkbox
                                    id={`video-use-title-${link.id}`}
                                    checked={usesTitleDescription}
                                    disabled={titleDescription === ""}
                                    onCheckedChange={(checked) => {
                                        if (checked) {
                                            setDescriptionBeforeTitle(description);
                                            setDescription(titleDescription);
                                        } else {
                                            setDescription(descriptionBeforeTitle);
                                        }
                                        setValidationError("");
                                    }}
                                />
                                <FieldLabel
                                    htmlFor={`video-use-title-${link.id}`}
                                    className="min-w-0 font-normal break-words"
                                >
                                    Use channel and title as description
                                </FieldLabel>
                            </Field>
                            <FieldError>{validationError || error}</FieldError>
                        </div>
                    </ScrollArea>
                    <DialogFooter className="mt-4 flex-row justify-end">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending || (status === "watched" && artists.length === 0)}>
                            {saveLabel}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
