import { useState, type FormEvent } from "react";

import type { LinkDetailsInput, LinkDto } from "@/types/types";
import { useArtists } from "@/hooks/useArtists";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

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
    const [rating, setRating] = useState(link.rating?.toString() ?? "");
    const [status, setStatus] = useState<LinkDto["status"]>(initialStatus ?? link.status);
    const [artistId, setArtistId] = useState(link.artistId?.toString() ?? "");
    const [isCollaboration, setIsCollaboration] = useState(link.isCollaboration);
    const [memberIds, setMemberIds] = useState(link.members.map((member) => member.id));
    const [validationError, setValidationError] = useState("");

    const selectedArtist = artists.find((artist) => artist.id === Number(artistId));
    const artistItems = [
        { label: "Select an artist", value: null },
        ...artists.map((artist) => ({
            label: `${artist.name}${artist.genre ? ` · ${artist.genre}` : ""}`,
            value: String(artist.id),
        })),
    ];
    const availableMembers = isCollaboration
        ? artists.flatMap((artist) => artist.members.map((member) => ({
            ...member,
            artistName: artist.name,
        })))
        : selectedArtist?.members.map((member) => ({
            ...member,
            artistName: selectedArtist.name,
        })) ?? [];

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const numericRating = rating === "" ? null : Number(rating);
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
            publishedAt: link.publishedAt,
            rating: numericRating,
            status,
            artistId: artistId ? Number(artistId) : null,
            isCollaboration,
            memberIds,
        }, () => onOpenChange(false));
    }

    let saveLabel = "Save details";
    if (isPending) saveLabel = "Saving…";
    else if (status === "watched") saveLabel = "Save as watched";
    const isCompletingWatchedVideo = status === "watched" && link.status !== "watched";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>{isCompletingWatchedVideo ? "Complete watched video details" : "Edit video details"}</DialogTitle>
                        <DialogDescription>
                            Add a description, at least one member, an artist, and a rating so this video appears in the artist collection.
                        </DialogDescription>
                    </DialogHeader>
                    {showStatus && (
                        <label className="grid gap-2 text-sm font-medium" htmlFor={`video-status-${link.id}`}>
                            Status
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
                        </label>
                    )}
                    <label className="grid gap-2 text-sm font-medium" htmlFor={`video-artist-${link.id}`}>
                        Artist / group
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
                                    <SelectLabel>Artists / groups</SelectLabel>
                                    {artistItems.map((item) => (
                                        <SelectItem key={item.value ?? "empty"} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </label>
                    {artistsError && <p role="alert" className="text-sm text-destructive">Artists could not be loaded.</p>}
                    <label className="flex items-center gap-2 text-sm font-medium">
                        <Input
                            type="checkbox"
                            checked={isCollaboration}
                            onChange={(event) => {
                                const collaborationEnabled = event.target.checked;
                                setIsCollaboration(collaborationEnabled);
                                if (!collaborationEnabled) {
                                    setMemberIds((current) => current.filter((id) =>
                                        selectedArtist?.members.some((member) => member.id === id),
                                    ));
                                }
                                setValidationError("");
                            }}
                            className="size-4 min-w-4 p-0"
                        />
                        Crossover / collaboration
                    </label>
                    {artistId && (
                        <fieldset className="grid gap-2">
                            <legend className="text-sm font-medium">
                                Members in the video{status === "watched" ? " (required)" : " (optional)"}
                            </legend>
                            {availableMembers.length > 0 ? (
                                <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
                                    {availableMembers.map((member) => (
                                        <label key={member.id} className="flex items-center gap-2 text-sm">
                                            <Input
                                                type="checkbox"
                                                checked={memberIds.includes(member.id)}
                                                onChange={(event) => {
                                                    setMemberIds((current) => event.target.checked
                                                        ? [...current, member.id]
                                                        : current.filter((id) => id !== member.id));
                                                    setValidationError("");
                                                }}
                                                className="size-4 min-w-4 p-0"
                                            />
                                            <span>
                                                {member.name}
                                                {member.status === "former" && " (former)"}
                                                {isCollaboration && ` · ${member.artistName}`}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    No members have been added to this artist yet. Add a member before marking this video as watched.
                                </p>
                            )}
                        </fieldset>
                    )}
                    <fieldset className="grid gap-2">
                        <legend className="text-sm font-medium">Rating</legend>
                        <div className="grid grid-cols-2 gap-2">
                            {ratingOptions.map((option) => (
                                <label
                                    key={option.value}
                                    className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
                                >
                                    <input
                                        type="radio"
                                        name={`video-rating-${link.id}`}
                                        value={option.value}
                                        aria-label={`${option.value}/10 ${option.label}`}
                                        checked={rating === String(option.value)}
                                        required={status === "watched"}
                                        onChange={(event) => {
                                            setRating(event.target.value);
                                            setValidationError("");
                                        }}
                                        className="size-4 accent-primary"
                                    />
                                    <span>
                                        <span className="block font-medium">{option.value}/10</span>
                                        <span className="block text-muted-foreground">{option.label}</span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <label className="grid gap-2 text-sm font-medium" htmlFor={`video-description-${link.id}`}>
                        Description
                        <textarea
                            id={`video-description-${link.id}`}
                            required={status === "watched"}
                            maxLength={5000}
                            rows={4}
                            value={description}
                            onChange={(event) => {
                                setDescription(event.target.value);
                                setValidationError("");
                            }}
                            className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                        />
                    </label>
                    {(validationError || error) && (
                        <p role="alert" className="text-sm text-destructive">{validationError || error}</p>
                    )}
                    <DialogFooter>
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
