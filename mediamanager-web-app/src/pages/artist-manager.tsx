import { Fragment, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    ArrowUpDown,
    ChevronDown,
    ChevronUp,
    CirclePlay,
    ExternalLink,
    Minus,
    Pencil,
    Plus,
    Search,
    Trash2,
} from "lucide-react";
import {
    columnFilteringFeature,
    createColumnHelper,
    createFilteredRowModel,
    createSortedRowModel,
    filterFn_includesString,
    rowSortingFeature,
    tableFeatures,
    useTable,
    type ColumnFiltersState,
    type SortingState,
} from "@tanstack/react-table";
import type {
    ArtistDto,
    ArtistInput,
    ArtistWithMembersDto,
    MemberDto,
    YouTubeChannelDto,
    YouTubeChannelInput,
} from "@/api/artists";
import type {
    HighlightInput,
    LinkDetailsInput,
    LinkDto,
    VideoHighlightDto,
} from "@/types/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    useDeleteLink,
    useDeleteVideoHighlight,
    useLinks,
    useSaveVideoHighlight,
    useUpdateLinkDetails,
} from "@/hooks/useLinks";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { formatYouTubeTimestamp, parseYouTubeTimestamp } from "@/lib/youtube-timestamp";
import {
    useArtists,
    useCreateArtist,
    useCreateMember,
    useCreateYouTubeChannel,
    useDeleteArtist,
    useDeleteMember,
    useDeleteYouTubeChannel,
    useUpdateArtist,
    useUpdateMember,
    useUpdateYouTubeChannel,
} from "@/hooks/useArtists";

type ArtistSave = (input: ArtistInput, onSuccess: () => void) => void;

function ArtistFormDialog({
    artist,
    isPending,
    error,
    onSave,
}: {
    artist?: ArtistDto;
    isPending: boolean;
    error?: string;
    onSave: ArtistSave;
}) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(artist?.name ?? "");
    const [genre, setGenre] = useState(artist?.genre ?? "");

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) return;

        onSave(
            { name: trimmedName, genre: genre.trim() || null },
            () => setOpen(false),
        );
    }

    return (
        <>
            <Button
                type="button"
                variant={artist ? "outline" : "default"}
                onClick={() => {
                    setName(artist?.name ?? "");
                    setGenre(artist?.genre ?? "");
                    setOpen(true);
                }}
            >
                {artist ? "Edit" : "Add artist"}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <form onSubmit={handleSubmit} className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>{artist ? `Edit ${artist.name}` : "Add an artist"}</DialogTitle>
                            <DialogDescription>
                                Add an artist or group and optionally set its music genre.
                            </DialogDescription>
                        </DialogHeader>
                        <Field>
                            <FieldLabel htmlFor="artist-name">Artist name</FieldLabel>
                            <Input
                                id="artist-name"
                                required
                                maxLength={100}
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="artist-genre">Music genre (optional)</FieldLabel>
                            <Input
                                id="artist-genre"
                                maxLength={100}
                                placeholder="For example, K-Pop or K-Rap"
                                value={genre}
                                onChange={(event) => setGenre(event.target.value)}
                            />
                        </Field>
                        <FieldError>{error}</FieldError>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isPending || !name.trim()}>
                                {isPending ? "Saving…" : "Save"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

function DeleteArtistDialog({
    artist,
    hasMembers,
    isPending,
    error,
    onDelete,
}: {
    artist: ArtistDto;
    hasMembers: boolean;
    isPending: boolean;
    error?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                disabled={hasMembers}
                title={hasMembers ? "Remove this artist's members first." : undefined}
                onClick={() => setOpen(true)}
            >
                Delete
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <div className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>Delete {artist.name}?</DialogTitle>
                            <DialogDescription>
                                Artists assigned to saved links cannot be deleted.
                            </DialogDescription>
                        </DialogHeader>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() => onDelete(artist.id, () => setOpen(false))}
                            >
                                {isPending ? "Deleting…" : "Delete"}
                            </Button>
                        </DialogFooter>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

type MemberSave = (
    input: { name: string; status: "active" | "former"; aliases: string[] },
    onSuccess: () => void,
) => void;

function MemberFormDialog({
    artistId,
    member,
    isPending,
    error,
    onSave,
}: {
    artistId: number;
    member?: MemberDto;
    isPending: boolean;
    error?: string;
    onSave: (
        artistId: number,
        input: { name: string; status: "active" | "former"; aliases: string[] },
        onSuccess: () => void,
    ) => void;
}) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(member?.name ?? "");
    const [status, setStatus] = useState<"active" | "former">(member?.status ?? "active");
    const [aliases, setAliases] = useState(member?.aliases.join(", ") ?? "");
    const memberStatusItems = [
        { label: "Active member", value: "active" },
        { label: "Former member", value: "former" },
    ] as const;

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) return;

        onSave(
            artistId,
            {
                name: trimmedName,
                status,
                aliases: [...new Set(aliases.split(",").map((alias) => alias.trim()).filter(Boolean))],
            },
            () => setOpen(false),
        );
    }

    return (
        <>
            <Button
                type="button"
                variant={member ? "ghost" : "outline"}
                size="sm"
                onClick={() => {
                    setName(member?.name ?? "");
                    setStatus(member?.status ?? "active");
                    setAliases(member?.aliases.join(", ") ?? "");
                    setOpen(true);
                }}
            >
                {member ? "Edit" : "Add member"}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <form onSubmit={handleSubmit} className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>{member ? `Edit ${member.name}` : "Add a member"}</DialogTitle>
                            <DialogDescription>
                                Add the member name and searchable spellings such as Korean or romanized names.
                            </DialogDescription>
                        </DialogHeader>
                        <Field>
                            <FieldLabel htmlFor="member-name">Display name</FieldLabel>
                            <Input
                                id="member-name"
                                required
                                maxLength={100}
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="member-aliases">Search aliases (comma-separated)</FieldLabel>
                            <Input
                                id="member-aliases"
                                maxLength={1000}
                                placeholder="Soomin, 수민, Kim Soo-min"
                                value={aliases}
                                onChange={(event) => setAliases(event.target.value)}
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="member-status">Membership status</FieldLabel>
                            <Select
                                items={memberStatusItems}
                                value={status}
                                onValueChange={(value) => {
                                    const selectedStatus = memberStatusItems.find((item) => item.value === value);
                                    if (selectedStatus) setStatus(selectedStatus.value);
                                }}
                            >
                                <SelectTrigger id="member-status" className="h-10 w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectGroup>
                                        <SelectLabel>Membership</SelectLabel>
                                        {memberStatusItems.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>
                        <FieldError>{error}</FieldError>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isPending || !name.trim()}>
                                {isPending ? "Saving…" : "Save"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

function DeleteMemberDialog({
    member,
    isPending,
    error,
    onDelete,
}: {
    member: MemberDto;
    isPending: boolean;
    error?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
                Delete
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <div className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>Delete {member.name}?</DialogTitle>
                            <DialogDescription>
                                Members assigned to saved videos cannot be deleted.
                            </DialogDescription>
                        </DialogHeader>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() => onDelete(member.id, () => setOpen(false))}
                            >
                                {isPending ? "Deleting…" : "Delete"}
                            </Button>
                        </DialogFooter>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

type YouTubeChannelSave = (input: YouTubeChannelInput, onSuccess: () => void) => void;

function YouTubeChannelFormDialog({
    artistId,
    channel,
    isPending,
    error,
    onSave,
}: {
    artistId: number;
    channel?: YouTubeChannelDto;
    isPending: boolean;
    error?: string;
    onSave: (artistId: number, input: YouTubeChannelInput, onSuccess: () => void) => void;
}) {
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState(channel?.url ?? "");
    const urlId = `youtube-channel-url-${artistId}-${channel?.id ?? "new"}`;

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedUrl = url.trim();
        if (!trimmedUrl) return;

        onSave(artistId, { url: trimmedUrl }, () => setOpen(false));
    }

    return (
        <>
            <Button
                type="button"
                variant={channel ? "ghost" : "outline"}
                size={channel ? "sm" : undefined}
                onClick={() => {
                    setUrl(channel?.url ?? "");
                    setOpen(true);
                }}
            >
                {channel ? "Edit" : "Add YouTube channel"}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <form onSubmit={handleSubmit} className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>{channel ? `Edit ${channel.name}` : "Add a YouTube channel"}</DialogTitle>
                            <DialogDescription>
                                Add its YouTube channel URL. The name comes from YouTube when available; otherwise, the channel handle or ID from the URL is used.
                            </DialogDescription>
                        </DialogHeader>
                        <Field>
                            <FieldLabel htmlFor={urlId}>YouTube channel URL</FieldLabel>
                            <Input
                                id={urlId}
                                required
                                maxLength={2048}
                                placeholder="https://www.youtube.com/@channel"
                                value={url}
                                onChange={(event) => setUrl(event.target.value)}
                            />
                        </Field>
                        <FieldError>{error}</FieldError>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isPending || !url.trim()}>
                                {isPending ? "Saving…" : "Save"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

function DeleteYouTubeChannelDialog({
    channel,
    isPending,
    error,
    onDelete,
}: {
    channel: YouTubeChannelDto;
    isPending: boolean;
    error?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
                Delete
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <div className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>Delete {channel.name}?</DialogTitle>
                            <DialogDescription>
                                This YouTube channel will be removed from this artist.
                            </DialogDescription>
                        </DialogHeader>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() => onDelete(channel.id, () => setOpen(false))}
                            >
                                {isPending ? "Deleting…" : "Delete"}
                            </Button>
                        </DialogFooter>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function DeleteVideoButton({
    link,
    isPending,
    error,
    onDelete,
}: {
    link: LinkDto;
    isPending: boolean;
    error?: string;
    onDelete: (onSuccess: () => void) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${link.title || "video"}`}
                title="Delete video"
                disabled={isPending}
                onClick={() => setOpen(true)}
            >
                <Trash2 aria-hidden="true" />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this video?</DialogTitle>
                    <DialogDescription>
                        {link.title || link.url} will be removed from this artist and your saved links.
                    </DialogDescription>
                </DialogHeader>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => onDelete(() => setOpen(false))}
                    >
                        {isPending ? "Deleting…" : "Delete video"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

const highlightKeywords: LinkDto["keywords"] = [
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

function VideoHighlightDialog({
    link,
    highlight,
    disabled = false,
    isPending,
    error,
    onSave,
}: {
    link: LinkDto;
    highlight?: VideoHighlightDto;
    disabled?: boolean;
    isPending: boolean;
    error?: string;
    onSave: (
        linkId: number,
        highlightId: number | undefined,
        input: HighlightInput,
        onSuccess: () => void,
    ) => void;
}) {
    const [open, setOpen] = useState(false);
    const [description, setDescription] = useState(highlight?.description ?? "");
    const [timestamp, setTimestamp] = useState(highlight
        ? formatYouTubeTimestamp(highlight.positionSeconds)
        : "");
    const [memberIds, setMemberIds] = useState(highlight?.members.map((member) => member.id) ?? []);
    const [keywords, setKeywords] = useState(highlight?.keywords ?? []);
    const [validationError, setValidationError] = useState("");
    const positionSeconds = parseYouTubeTimestamp(timestamp);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!description.trim()) {
            setValidationError("Enter a description for this highlight.");
            return;
        }
        if (positionSeconds === null) {
            setValidationError("Enter a valid timestamp such as 05:25.");
            return;
        }

        onSave(link.id, highlight?.id, {
            description: description.trim(),
            positionSeconds,
            memberIds,
            keywords,
        }, () => setOpen(false));
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (nextOpen) {
                    setDescription(highlight?.description ?? "");
                    setTimestamp(highlight ? formatYouTubeTimestamp(highlight.positionSeconds) : "");
                    setMemberIds(highlight?.members.map((member) => member.id) ?? []);
                    setKeywords(highlight?.keywords ?? []);
                    setValidationError("");
                }
            }}
        >
            <Button
                type="button"
                variant="ghost"
                size={highlight ? "icon-sm" : "sm"}
                aria-label={highlight
                    ? `Edit highlight ${highlight.description}`
                    : `Add highlight to ${link.title || "video"}`}
                title={highlight ? "Edit highlight" : "Add highlight"}
                disabled={disabled}
                onClick={() => setOpen(true)}
            >
                {highlight
                    ? <Pencil aria-hidden="true" />
                    : <><Plus aria-hidden="true" /> Add highlight</>}
            </Button>
            <DialogContent className="h-[min(90dvh,40rem)] max-h-[calc(100dvh-2rem)] grid-rows-[minmax(0,1fr)] overflow-hidden">
                <form onSubmit={submit} className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0">
                    <DialogHeader className="pb-4">
                        <DialogTitle>{highlight ? "Edit highlight" : "Add highlight"}</DialogTitle>
                        <DialogDescription>
                            Save a memorable moment from {link.title || "this video"}.
                        </DialogDescription>
                    </DialogHeader>
                    <ScrollArea className="min-h-0">
                        <div className="grid gap-4 pr-3 pb-1">
                            <Field>
                                <FieldLabel htmlFor={`highlight-description-${link.id}-${highlight?.id ?? "new"}`}>
                                    Description
                                </FieldLabel>
                                <Textarea
                                    id={`highlight-description-${link.id}-${highlight?.id ?? "new"}`}
                                    required
                                    maxLength={5000}
                                    rows={3}
                                    value={description}
                                    onChange={(event) => {
                                        setDescription(event.target.value);
                                        setValidationError("");
                                    }}
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor={`highlight-timestamp-${link.id}-${highlight?.id ?? "new"}`}>
                                    Timestamp
                                </FieldLabel>
                                <Input
                                    id={`highlight-timestamp-${link.id}-${highlight?.id ?? "new"}`}
                                    inputMode="numeric"
                                    placeholder="05:25"
                                    value={timestamp}
                                    aria-invalid={timestamp.length > 0 && positionSeconds === null}
                                    onChange={(event) => {
                                        setTimestamp(event.target.value);
                                        setValidationError("");
                                    }}
                                />
                                {timestamp.length > 0 && positionSeconds === null && (
                                    <FieldError>Enter minutes:seconds or hours:minutes:seconds.</FieldError>
                                )}
                            </Field>
                            <Field>
                                <FieldLabel>Members</FieldLabel>
                                {link.members.length > 0 ? (
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {link.members.map((member) => (
                                            <Field key={member.id} orientation="horizontal" className="items-center gap-2">
                                                <Checkbox
                                                    id={`highlight-member-${link.id}-${highlight?.id ?? "new"}-${member.id}`}
                                                    checked={memberIds.includes(member.id)}
                                                    onCheckedChange={(checked) => setMemberIds((current) => checked
                                                        ? [...new Set([...current, member.id])]
                                                        : current.filter((id) => id !== member.id))}
                                                />
                                                <FieldLabel
                                                    htmlFor={`highlight-member-${link.id}-${highlight?.id ?? "new"}-${member.id}`}
                                                    className="font-normal"
                                                >
                                                    {member.name}
                                                </FieldLabel>
                                            </Field>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Add members to the video before assigning them to a highlight.
                                    </p>
                                )}
                            </Field>
                            <Field>
                                <FieldLabel>Keywords</FieldLabel>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {highlightKeywords.map((keyword) => (
                                        <Field key={keyword} orientation="horizontal" className="items-center gap-2">
                                            <Checkbox
                                                id={`highlight-keyword-${link.id}-${highlight?.id ?? "new"}-${keyword}`}
                                                checked={keywords.includes(keyword)}
                                                onCheckedChange={(checked) => setKeywords((current) => checked
                                                    ? [...new Set([...current, keyword])]
                                                    : current.filter((value) => value !== keyword))}
                                            />
                                            <FieldLabel
                                                htmlFor={`highlight-keyword-${link.id}-${highlight?.id ?? "new"}-${keyword}`}
                                                className="font-normal"
                                            >
                                                {keyword}
                                            </FieldLabel>
                                        </Field>
                                    ))}
                                </div>
                            </Field>
                            <FieldError>{validationError || error}</FieldError>
                        </div>
                    </ScrollArea>
                    <DialogFooter className="mt-4 flex-row justify-end">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending || !description.trim() || positionSeconds === null}>
                            {isPending ? "Saving…" : "Save highlight"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function DeleteVideoHighlightButton({
    highlight,
    isPending,
    error,
    onDelete,
}: {
    highlight: VideoHighlightDto;
    isPending: boolean;
    error?: string;
    onDelete: (onSuccess: () => void) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete highlight ${highlight.description}`}
                title="Delete highlight"
                disabled={isPending}
                onClick={() => setOpen(true)}
            >
                <Trash2 aria-hidden="true" />
            </Button>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete this highlight?</DialogTitle>
                    <DialogDescription>{highlight.description}</DialogDescription>
                </DialogHeader>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => onDelete(() => setOpen(false))}
                    >
                        {isPending ? "Deleting…" : "Delete highlight"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

const artistVideoTableFeatures = tableFeatures({
    columnFilteringFeature,
    rowSortingFeature,
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    filterFns: { includesString: filterFn_includesString },
});
type ArtistVideoTableFeatures = typeof artistVideoTableFeatures;

function ArtistVideosTable({
    artistName,
    year,
    links,
    pendingLinkId,
    errorLinkId,
    deleteError,
    updatePendingLinkId,
    updateErrorLinkId,
    updateError,
    saveHighlightPendingLinkId,
    saveHighlightPendingId,
    saveHighlightErrorLinkId,
    saveHighlightErrorId,
    saveHighlightError,
    deleteHighlightPendingLinkId,
    deleteHighlightPendingId,
    deleteHighlightErrorLinkId,
    deleteHighlightErrorId,
    deleteHighlightError,
    onDelete,
    onUpdate,
    onSaveHighlight,
    onDeleteHighlight,
}: {
    artistName: string;
    year: string;
    links: LinkDto[];
    pendingLinkId?: number;
    errorLinkId?: number;
    deleteError?: string;
    updatePendingLinkId?: number;
    updateErrorLinkId?: number;
    updateError?: string;
    saveHighlightPendingLinkId?: number;
    saveHighlightPendingId?: number;
    saveHighlightErrorLinkId?: number;
    saveHighlightErrorId?: number;
    saveHighlightError?: string;
    deleteHighlightPendingLinkId?: number;
    deleteHighlightPendingId?: number;
    deleteHighlightErrorLinkId?: number;
    deleteHighlightErrorId?: number;
    deleteHighlightError?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
    onUpdate: (id: number, details: LinkDetailsInput, onSuccess: () => void) => void;
    onSaveHighlight: (
        linkId: number,
        highlightId: number | undefined,
        input: HighlightInput,
        onSuccess: () => void,
    ) => void;
    onDeleteHighlight: (linkId: number, highlightId: number, onSuccess: () => void) => void;
}) {
    const [sorting, setSorting] = useState<SortingState>([{ id: "rating", desc: true }]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [expandedLinkIds, setExpandedLinkIds] = useState<Set<number>>(() => new Set());
    const [editingLinkId, setEditingLinkId] = useState<number | null>(null);
    const columns = useMemo(() => {
        const columnHelper = createColumnHelper<ArtistVideoTableFeatures, LinkDto>();
        return columnHelper.columns([
            columnHelper.accessor((link) => link.description ?? "", {
                id: "description",
                header: "Description",
                cell: ({ getValue }) => getValue().trim() || "—",
            }),
            columnHelper.accessor((link) => link.members
                .map((member) => member.artistName && member.artistName !== link.artistName
                    ? `${member.name} · ${member.artistName}`
                    : member.name)
                .join(", "), {
                id: "members",
                header: "Members",
                filterFn: "includesString",
                cell: ({ getValue }) => getValue() || "—",
            }),
            columnHelper.accessor((link) => link.keywords.join(" "), {
                id: "keywords",
                header: "Keywords",
                filterFn: "includesString",
                cell: ({ row }) => row.original.keywords.length > 0
                    ? (
                        <div className="flex flex-wrap gap-1">
                            {row.original.keywords.map((keyword) => (
                                <Badge key={keyword} variant="secondary">{keyword}</Badge>
                            ))}
                        </div>
                    )
                    : "—",
            }),
            columnHelper.accessor((link) => link.rating ?? 0, {
                id: "rating",
                header: ({ column }) => {
                    const sort = column.getIsSorted();
                    const nextDirection = sort === "asc" ? "descending" : "ascending";
                    let SortIcon = ArrowUpDown;
                    if (sort === "asc") {
                        SortIcon = ArrowUp;
                    } else if (sort === "desc") {
                        SortIcon = ArrowDown;
                    }
                    return (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="-ml-2 h-8"
                            aria-label={`Sort by rating ${nextDirection}`}
                            onClick={() => column.toggleSorting(sort === "asc")}
                        >
                            Rating
                            <SortIcon aria-hidden="true" />
                        </Button>
                    );
                },
                cell: ({ row }) => row.original.rating === null ? "—" : `${row.original.rating}/10`,
            }),
            columnHelper.display({
                id: "details",
                header: () => <span className="sr-only">Video details</span>,
                cell: ({ row }) => {
                    const link = row.original;
                    const expanded = expandedLinkIds.has(link.id);
                    return (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`${expanded ? "Hide" : "Show"} details for ${link.title || "video"}`}
                            title={`${expanded ? "Hide" : "Show"} video details`}
                            aria-expanded={expanded}
                            aria-controls={`video-details-${link.id}`}
                            onClick={() => setExpandedLinkIds((current) => {
                                const next = new Set(current);
                                if (next.has(link.id)) next.delete(link.id);
                                else next.add(link.id);
                                return next;
                            })}
                        >
                            {expanded ? <Minus aria-hidden="true" /> : <Plus aria-hidden="true" />}
                        </Button>
                    );
                },
            }),
            columnHelper.display({
                id: "actions",
                header: () => <span className="sr-only">Actions</span>,
                cell: ({ row }) => {
                    const link = row.original;
                    return (
                        <div className="flex items-center justify-end gap-1">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Edit details for ${link.title || "video"}`}
                                title="Edit video details"
                                onClick={() => setEditingLinkId(link.id)}
                            >
                                <Pencil aria-hidden="true" />
                            </Button>
                            {editingLinkId === link.id && (
                                <DialogVideoDetails
                                    link={link}
                                    open
                                    showStatus={false}
                                    onOpenChange={(open) => {
                                        if (!open) setEditingLinkId(null);
                                    }}
                                    isPending={updatePendingLinkId === link.id}
                                    error={updateErrorLinkId === link.id ? updateError : undefined}
                                    onSave={(details, onSuccess) => onUpdate(link.id, details, onSuccess)}
                                />
                            )}
                            <DialogOpenYouTubeLink url={link.url}>
                                {(openDialog) => (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Open ${link.title || "video"} on YouTube`}
                                        title="Open on YouTube"
                                        onClick={() => openDialog()}
                                    >
                                        <ExternalLink aria-hidden="true" />
                                    </Button>
                                )}
                            </DialogOpenYouTubeLink>
                            <DeleteVideoButton
                                link={link}
                                isPending={pendingLinkId === link.id}
                                error={errorLinkId === link.id ? deleteError : undefined}
                                onDelete={(onSuccess) => onDelete(link.id, onSuccess)}
                            />
                        </div>
                    );
                },
            }),
        ]);
    }, [
        deleteError,
        errorLinkId,
        expandedLinkIds,
        editingLinkId,
        onDelete,
        onUpdate,
        pendingLinkId,
        updateError,
        updateErrorLinkId,
        updatePendingLinkId,
    ]);
    const table = useTable({
        features: artistVideoTableFeatures,
        data: links,
        columns,
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        state: { sorting, columnFilters },
    });
    const memberFilter = String(table.getColumn("members")?.getFilterValue() ?? "");
    const keywordFilter = String(table.getColumn("keywords")?.getFilterValue() ?? "");
    const rows = table.getRowModel().rows;

    return (
        <div className="mt-3 min-w-0 max-w-full space-y-3">
            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
                <Input
                    type="search"
                    aria-label="Filter by member"
                    placeholder="Filter members"
                    value={memberFilter}
                    onChange={(event) => table.getColumn("members")?.setFilterValue(event.target.value)}
                    className="w-full min-w-0 max-w-sm"
                />
                <Input
                    type="search"
                    aria-label="Filter by keyword"
                    placeholder="Filter keywords"
                    value={keywordFilter}
                    onChange={(event) => table.getColumn("keywords")?.setFilterValue(event.target.value)}
                    className="w-full min-w-0 max-w-sm"
                />
            </div>
            <Table aria-label={`${artistName} videos from ${year}`}>
                <TableHeader className="hidden sm:table-header-group">
                    {table.getHeaderGroups().map((headerGroup) => (
                        <TableRow key={headerGroup.id}>
                            {headerGroup.headers.map((header) => (
                                <TableHead
                                    key={header.id}
                                    className={header.id === "members" || header.id === "keywords"
                                        ? "hidden whitespace-normal sm:table-cell"
                                        : "whitespace-normal"}
                                >
                                    {header.isPlaceholder ? null : (
                                        <table.FlexRender header={header} />
                                    )}
                                </TableHead>
                            ))}
                        </TableRow>
                    ))}
                </TableHeader>
                <TableBody className="grid min-w-0 gap-2 sm:table-row-group">
                    {rows.length > 0 ? rows.map((row) => {
                        const link = row.original;
                        const highlights = link.highlights ?? [];
                        const expanded = expandedLinkIds.has(link.id);
                        return (
                            <Fragment key={row.id}>
                                <TableRow
                                    data-testid={`artist-video-row-${link.id}`}
                                    className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 rounded-md border p-3 sm:table-row sm:rounded-none sm:border-0 sm:p-0"
                                >
                                    {row.getAllCells().map((cell) => (
                                        <TableCell
                                            key={cell.id}
                                            className={cell.column.id === "members" || cell.column.id === "keywords"
                                                ? "hidden whitespace-normal sm:table-cell"
                                                : cell.column.id === "description"
                                                    ? "col-start-1 row-start-1 block min-w-0 whitespace-normal p-0 sm:table-cell sm:p-2 sm:whitespace-nowrap"
                                                    : cell.column.id === "rating"
                                                        ? "col-start-2 row-start-1 block whitespace-normal p-0 text-right sm:table-cell sm:p-2 sm:text-left sm:whitespace-nowrap"
                                                        : cell.column.id === "details"
                                                            ? "col-start-2 row-start-2 block justify-self-end p-0 sm:table-cell sm:p-2"
                                                            : "col-span-2 row-start-3 block p-0 sm:table-cell sm:p-2"}
                                        >
                                            {cell.column.id === "description" && (
                                                <span className="mb-1 block text-xs text-muted-foreground sm:hidden">
                                                    Description
                                                </span>
                                            )}
                                            {cell.column.id === "rating" && (
                                                <span className="mb-1 block text-xs text-muted-foreground sm:hidden">
                                                    Rating
                                                </span>
                                            )}
                                            <table.FlexRender cell={cell} />
                                        </TableCell>
                                    ))}
                                </TableRow>
                                {expanded && (
                                    <TableRow className="block min-w-0 rounded-md border p-3 sm:table-row sm:rounded-none sm:border-0 sm:p-0">
                                        <TableCell
                                            id={`video-details-${link.id}`}
                                            colSpan={row.getAllCells().length}
                                            className="block whitespace-normal p-0 sm:table-cell sm:p-2"
                                        >
                                            <dl className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
                                                <div>
                                                    <dt className="text-xs font-medium text-muted-foreground">Channel</dt>
                                                    <dd>{link.channelName || "Channel unavailable"}</dd>
                                                </div>
                                                <div>
                                                    <dt className="text-xs font-medium text-muted-foreground">Title</dt>
                                                    <dd className="break-words">{link.title || link.url}</dd>
                                                </div>
                                                <div>
                                                    <dt className="text-xs font-medium text-muted-foreground">Published</dt>
                                                    <dd>{link.publishedAt ?? "Unknown"}</dd>
                                                </div>
                                                <div className="sm:hidden">
                                                    <dt className="text-xs font-medium text-muted-foreground">Members</dt>
                                                    <dd className="break-words">{link.members.map((member) => member.name).join(", ") || "—"}</dd>
                                                </div>
                                                <div className="sm:hidden">
                                                    <dt className="text-xs font-medium text-muted-foreground">Keywords</dt>
                                                    <dd className="mt-1 flex flex-wrap gap-1">
                                                        {link.keywords.length > 0
                                                            ? link.keywords.map((keyword) => (
                                                                <Badge key={keyword} variant="secondary">{keyword}</Badge>
                                                            ))
                                                            : "—"}
                                                    </dd>
                                                </div>
                                            </dl>
                                            <section className="mt-4 border-t pt-3" aria-label={`${link.title || "Video"} highlights`}>
                                                <div className="mb-3 flex items-center justify-between gap-2">
                                                    <h4 className="text-sm font-medium">
                                                        Highlights ({highlights.length}/100)
                                                    </h4>
                                                    <VideoHighlightDialog
                                                        link={link}
                                                        disabled={highlights.length >= 100}
                                                        isPending={saveHighlightPendingLinkId === link.id
                                                            && saveHighlightPendingId === undefined}
                                                        error={saveHighlightErrorLinkId === link.id
                                                            && saveHighlightErrorId === undefined
                                                            ? saveHighlightError
                                                            : undefined}
                                                        onSave={onSaveHighlight}
                                                    />
                                                </div>
                                                {highlights.length > 0 ? (
                                                    <ul className="grid gap-2">
                                                        {highlights
                                                            .slice()
                                                            .sort((first, second) =>
                                                                first.positionSeconds - second.positionSeconds,
                                                            )
                                                            .map((highlight) => {
                                                                const isSaving = saveHighlightPendingLinkId === link.id
                                                                    && saveHighlightPendingId === highlight.id;
                                                                const saveError = saveHighlightErrorLinkId === link.id
                                                                    && saveHighlightErrorId === highlight.id
                                                                    ? saveHighlightError
                                                                    : undefined;
                                                                const isDeleting = deleteHighlightPendingLinkId === link.id
                                                                    && deleteHighlightPendingId === highlight.id;
                                                                const deleteError = deleteHighlightErrorLinkId === link.id
                                                                    && deleteHighlightErrorId === highlight.id
                                                                    ? deleteHighlightError
                                                                    : undefined;
                                                                return (
                                                                    <li key={highlight.id} className="rounded-lg border p-3">
                                                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                                                            <dl className="grid min-w-0 flex-1 gap-3 sm:grid-cols-5">
                                                                                <div className="sm:col-span-2">
                                                                                    <dt className="text-xs font-medium text-muted-foreground">Description</dt>
                                                                                    <dd className="break-words">{highlight.description}</dd>
                                                                                </div>
                                                                                <div>
                                                                                    <dt className="text-xs font-medium text-muted-foreground">Members</dt>
                                                                                    <dd>{highlight.members.map((member) => member.name).join(", ") || "—"}</dd>
                                                                                </div>
                                                                                <div>
                                                                                    <dt className="text-xs font-medium text-muted-foreground">Keywords</dt>
                                                                                    <dd className="mt-1 flex flex-wrap gap-1">
                                                                                        {highlight.keywords.length > 0
                                                                                            ? highlight.keywords.map((keyword) => (
                                                                                                <Badge key={keyword} variant="secondary">{keyword}</Badge>
                                                                                            ))
                                                                                            : "—"}
                                                                                    </dd>
                                                                                </div>
                                                                                <div>
                                                                                    <dt className="text-xs font-medium text-muted-foreground">Timestamp</dt>
                                                                                    <dd className="tabular-nums">
                                                                                        {formatYouTubeTimestamp(highlight.positionSeconds)}
                                                                                    </dd>
                                                                                </div>
                                                                            </dl>
                                                                            <div className="flex shrink-0 items-center gap-1">
                                                                                <DialogOpenYouTubeLink
                                                                                    url={link.url}
                                                                                    timestampInput={{
                                                                                        positionSeconds: highlight.positionSeconds,
                                                                                        isSaving,
                                                                                        error: saveError ?? null,
                                                                                        onSave: (positionSeconds, onSuccess) => onSaveHighlight(
                                                                                            link.id,
                                                                                            highlight.id,
                                                                                            {
                                                                                                description: highlight.description,
                                                                                                positionSeconds,
                                                                                                memberIds: highlight.members.map((member) => member.id),
                                                                                                keywords: highlight.keywords,
                                                                                            },
                                                                                            onSuccess,
                                                                                        ),
                                                                                    }}
                                                                                >
                                                                                    {(openDialog) => (
                                                                                        <Button
                                                                                            type="button"
                                                                                            variant="ghost"
                                                                                            size="icon-sm"
                                                                                            aria-label={`Open ${highlight.description} at ${formatYouTubeTimestamp(highlight.positionSeconds)} on YouTube`}
                                                                                            title="Open or save timestamp on YouTube"
                                                                                            onClick={() => openDialog({ withTimestamp: true })}
                                                                                        >
                                                                                            <CirclePlay aria-hidden="true" />
                                                                                        </Button>
                                                                                    )}
                                                                                </DialogOpenYouTubeLink>
                                                                                <VideoHighlightDialog
                                                                                    link={link}
                                                                                    highlight={highlight}
                                                                                    isPending={isSaving}
                                                                                    error={saveError}
                                                                                    onSave={onSaveHighlight}
                                                                                />
                                                                                <DeleteVideoHighlightButton
                                                                                    highlight={highlight}
                                                                                    isPending={isDeleting}
                                                                                    error={deleteError}
                                                                                    onDelete={(onSuccess) => onDeleteHighlight(
                                                                                        link.id,
                                                                                        highlight.id,
                                                                                        onSuccess,
                                                                                    )}
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                        {saveError && <p role="alert" className="mt-2 text-sm text-destructive">{saveError}</p>}
                                                                        {deleteError && <p role="alert" className="mt-2 text-sm text-destructive">{deleteError}</p>}
                                                                    </li>
                                                                );
                                                            })}
                                                    </ul>
                                                ) : (
                                                    <p className="text-sm text-muted-foreground">No highlights saved for this video.</p>
                                                )}
                                            </section>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </Fragment>
                        );
                    }) : (
                        <TableRow className="block sm:table-row">
                            <TableCell colSpan={columns.length} className="block h-24 text-center text-muted-foreground sm:table-cell">
                                No videos match these filters.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
    );
}

export function ArtistManager() {
    const { data: artists = [], isPending, isError } = useArtists();
    const { data: links = [], isPending: linksPending, isError: linksError } = useLinks();
    const [artistSearch, setArtistSearch] = useState("");
    const [selectedArtistId, setSelectedArtistId] = useState<number | null>(null);
    const [expandedArtistIds, setExpandedArtistIds] = useState<Set<number>>(() => new Set());
    const [expandedYouTubeChannelIds, setExpandedYouTubeChannelIds] = useState<Set<number>>(() => new Set());
    const [expandedYearIds, setExpandedYearIds] = useState<Set<string>>(() => new Set());
    const createMutation = useCreateArtist();
    const updateMutation = useUpdateArtist();
    const deleteMutation = useDeleteArtist();
    const createMemberMutation = useCreateMember();
    const updateMemberMutation = useUpdateMember();
    const deleteMemberMutation = useDeleteMember();
    const createYouTubeChannelMutation = useCreateYouTubeChannel();
    const updateYouTubeChannelMutation = useUpdateYouTubeChannel();
    const deleteYouTubeChannelMutation = useDeleteYouTubeChannel();
    const deleteLinkMutation = useDeleteLink();
    const updateLinkMutation = useUpdateLinkDetails();
    const saveHighlightMutation = useSaveVideoHighlight();
    const deleteHighlightMutation = useDeleteVideoHighlight();
    const selectedArtist = artists.find((artist) => artist.id === selectedArtistId);

    function create(input: ArtistInput, onSuccess: () => void) {
        createMutation.mutate(input, { onSuccess });
    }

    function update(artist: ArtistDto): ArtistSave {
        return (input, onSuccess) => updateMutation.mutate({ ...input, id: artist.id }, { onSuccess });
    }

    function remove(id: number, onSuccess: () => void) {
        deleteMutation.mutate(id, { onSuccess });
    }

    function addMember(
        artistId: number,
        input: { name: string; status: "active" | "former"; aliases: string[] },
        onSuccess: () => void,
    ) {
        createMemberMutation.mutate({ artistId, ...input }, { onSuccess });
    }

    function editMember(member: MemberDto): MemberSave {
        return (input, onSuccess) => updateMemberMutation.mutate(
            { id: member.id, ...input },
            { onSuccess },
        );
    }

    function removeMember(id: number, onSuccess: () => void) {
        deleteMemberMutation.mutate(id, { onSuccess });
    }

    function addYouTubeChannel(
        artistId: number,
        input: YouTubeChannelInput,
        onSuccess: () => void,
    ) {
        createYouTubeChannelMutation.mutate({ artistId, ...input }, { onSuccess });
    }

    function editYouTubeChannel(channel: YouTubeChannelDto): YouTubeChannelSave {
        return (input, onSuccess) => updateYouTubeChannelMutation.mutate(
            { id: channel.id, ...input },
            { onSuccess },
        );
    }

    function removeYouTubeChannel(id: number, onSuccess: () => void) {
        deleteYouTubeChannelMutation.mutate(id, { onSuccess });
    }

    function renderArtistList() {
        if (isPending) {
            return <p role="status" className="rounded-xl border p-4 text-sm">Loading artists…</p>;
        }
        if (isError) {
            return (
                <p role="alert" className="rounded-xl border border-destructive/40 p-4 text-sm text-destructive">
                    Artists could not be loaded.
                </p>
            );
        }
        if (artists.length === 0) {
            return (
                <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                    No artists yet. Add an artist before saving a link.
                </p>
            );
        }

        const normalizedSearch = artistSearch.trim().toLocaleLowerCase();
        const filteredArtists = artists.filter((artist: ArtistWithMembersDto) =>
            `${artist.name} ${artist.genre ?? ""}`.toLocaleLowerCase().includes(normalizedSearch),
        );

        if (filteredArtists.length === 0) {
            return (
                <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                    No artists match your search.
                </p>
            );
        }

        if (selectedArtistId === null) {
            return (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredArtists.map((artist) => {
                        const videoCount = links.filter((link) =>
                            link.artistId === artist.id && link.status === "watched").length;
                        return (
                            <Card key={artist.id} className="p-0">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-auto w-full justify-start rounded-xl p-4 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                                    onClick={() => setSelectedArtistId(artist.id)}
                                    aria-label={`Open ${artist.name}`}
                                >
                                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                                        <span className="truncate font-semibold">{artist.name}</span>
                                        <span className="text-sm text-muted-foreground">
                                            {artist.genre ?? "Genre not set"} · {videoCount} {videoCount === 1 ? "video" : "videos"}
                                        </span>
                                    </span>
                                </Button>
                            </Card>
                        );
                    })}
                </div>
            );
        }

        return (
            <div className="grid gap-3">
                {filteredArtists
                    .filter((artist) => artist.id === selectedArtistId)
                    .map((artist: ArtistWithMembersDto) => {
                        const membersExpanded = expandedArtistIds.has(artist.id);
                        const channelsExpanded = expandedYouTubeChannelIds.has(artist.id);
                        const channelsId = `artist-${artist.id}-youtube-channels`;
                        const membersId = `artist-${artist.id}-members`;
                        const artistLinks = links.filter((link) =>
                            link.artistId === artist.id && link.status === "watched");
                        const linksByYear = new Map<string, typeof artistLinks>();
                        for (const link of artistLinks) {
                            const year = link.publishedAt?.slice(0, 4) ?? "Unknown year";
                            linksByYear.set(year, [...(linksByYear.get(year) ?? []), link]);
                        }
                        const years = [...linksByYear.keys()].sort((first, second) => {
                            if (first === "Unknown year") return 1;
                            if (second === "Unknown year") return -1;
                            return second.localeCompare(first);
                        });
                        let videosByYearContent: ReactNode;
                        if (linksPending) {
                            videosByYearContent = <p role="status" className="text-sm text-muted-foreground">Loading videos…</p>;
                        } else if (linksError) {
                            videosByYearContent = <p role="alert" className="text-sm text-destructive">Videos could not be loaded.</p>;
                        } else if (years.length === 0) {
                            videosByYearContent = <p className="text-sm text-muted-foreground">No videos assigned to this artist yet.</p>;
                        } else {
                            videosByYearContent = (
                                <div className="grid min-w-0 w-full gap-2">
                                    {years.map((year) => {
                                        const yearId = `${artist.id}-${year}`;
                                        const yearLinks = linksByYear.get(year) ?? [];
                                        return (
                                            <Collapsible
                                                key={yearId}
                                                open={expandedYearIds.has(yearId)}
                                                onOpenChange={(open) => setExpandedYearIds((current) => {
                                                    const next = new Set(current);
                                                    if (open) next.add(yearId);
                                                    else next.delete(yearId);
                                                    return next;
                                                })}
                                                className="min-w-0 w-full rounded-lg border p-3"
                                            >
                                                <CollapsibleTrigger
                                                    render={
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            className="w-full justify-between px-2.5"
                                                            aria-label={`${year} videos (${yearLinks.length})`}
                                                        />
                                                    }
                                                >
                                                    <span>{year}</span>
                                                    <span className="text-sm text-muted-foreground">
                                                        {yearLinks.length} {yearLinks.length === 1 ? "video" : "videos"}
                                                    </span>
                                                </CollapsibleTrigger>
                                                <CollapsibleContent className="min-w-0 pt-2">
                                                    <ArtistVideosTable
                                                        artistName={artist.name}
                                                        year={year}
                                                        links={yearLinks}
                                                        pendingLinkId={deleteLinkMutation.isPending
                                                            ? deleteLinkMutation.variables
                                                            : undefined}
                                                        errorLinkId={deleteLinkMutation.variables}
                                                        deleteError={deleteLinkMutation.error?.message}
                                                        updatePendingLinkId={updateLinkMutation.isPending
                                                            ? updateLinkMutation.variables?.id
                                                            : undefined}
                                                        updateErrorLinkId={updateLinkMutation.variables?.id}
                                                        updateError={updateLinkMutation.error?.message}
                                                        saveHighlightPendingLinkId={saveHighlightMutation.isPending
                                                            ? saveHighlightMutation.variables?.linkId
                                                            : undefined}
                                                        saveHighlightPendingId={saveHighlightMutation.isPending
                                                            ? saveHighlightMutation.variables?.highlightId
                                                            : undefined}
                                                        saveHighlightErrorLinkId={saveHighlightMutation.variables?.linkId}
                                                        saveHighlightErrorId={saveHighlightMutation.variables?.highlightId}
                                                        saveHighlightError={saveHighlightMutation.error?.message}
                                                        deleteHighlightPendingLinkId={deleteHighlightMutation.isPending
                                                            ? deleteHighlightMutation.variables?.linkId
                                                            : undefined}
                                                        deleteHighlightPendingId={deleteHighlightMutation.isPending
                                                            ? deleteHighlightMutation.variables?.highlightId
                                                            : undefined}
                                                        deleteHighlightErrorLinkId={deleteHighlightMutation.variables?.linkId}
                                                        deleteHighlightErrorId={deleteHighlightMutation.variables?.highlightId}
                                                        deleteHighlightError={deleteHighlightMutation.error?.message}
                                                        onDelete={(id, onSuccess) => deleteLinkMutation.mutate(
                                                            id,
                                                            { onSuccess },
                                                        )}
                                                        onUpdate={(id, details, onSuccess) => updateLinkMutation.mutate(
                                                            { id, details },
                                                            { onSuccess },
                                                        )}
                                                        onSaveHighlight={(linkId, highlightId, highlight, onSuccess) =>
                                                            saveHighlightMutation.mutate(
                                                                { linkId, highlightId, highlight },
                                                                { onSuccess },
                                                            )}
                                                        onDeleteHighlight={(linkId, highlightId, onSuccess) =>
                                                            deleteHighlightMutation.mutate(
                                                                { linkId, highlightId },
                                                                { onSuccess },
                                                            )}
                                                    />
                                                </CollapsibleContent>
                                            </Collapsible>
                                        );
                                    })}
                                </div>
                            );
                        }

                        return (
                            <Card key={artist.id} className="gap-3 p-4">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <h3 id="artists-heading" className="truncate font-semibold">{artist.name}</h3>
                                        <p className="text-sm text-muted-foreground">{artist.genre ?? "Genre not set"}</p>
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                        <ArtistFormDialog
                                            artist={artist}
                                            isPending={updateMutation.isPending}
                                            error={updateMutation.error?.message}
                                            onSave={update(artist)}
                                        />
                                        <DeleteArtistDialog
                                            artist={artist}
                                            hasMembers={artist.members.length > 0}
                                            isPending={deleteMutation.isPending}
                                            error={deleteMutation.error?.message}
                                            onDelete={remove}
                                        />
                                    </div>
                                </div>
                                <div className="min-w-0">
                                    <Separator className="mb-3" />
                                    <div className="min-w-0">
                                        <Collapsible
                                            open={channelsExpanded}
                                            onOpenChange={(open) => setExpandedYouTubeChannelIds((current) => {
                                                const next = new Set(current);
                                                if (open) next.add(artist.id);
                                                else next.delete(artist.id);
                                                return next;
                                            })}
                                            className="grid min-w-0 grid-cols-1 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-x-2"
                                        >
                                            <CollapsibleTrigger
                                                render={
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="w-full min-w-0 justify-start whitespace-normal text-left"
                                                        aria-controls={channelsId}
                                                    />
                                                }
                                            >
                                                {channelsExpanded
                                                    ? <ChevronUp aria-hidden="true" />
                                                    : <ChevronDown aria-hidden="true" />}
                                                YouTube channels ({artist.youtubeChannels.length})
                                            </CollapsibleTrigger>
                                            <div className="justify-self-end sm:col-start-2 sm:row-start-1">
                                                <YouTubeChannelFormDialog
                                                    artistId={artist.id}
                                                    isPending={createYouTubeChannelMutation.isPending}
                                                    error={createYouTubeChannelMutation.error?.message}
                                                    onSave={addYouTubeChannel}
                                                />
                                            </div>
                                            <CollapsibleContent id={channelsId} keepMounted className="col-span-full min-w-0">
                                                {artist.youtubeChannels.length > 0 ? (
                                                    <ul className="grid min-w-0 gap-2 pt-2">
                                                        {artist.youtubeChannels.map((channel) => (
                                                            <li key={channel.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md border p-2 sm:items-center">
                                                                <DialogOpenYouTubeLink
                                                                    url={channel.url}
                                                                    dialogTitle={`Open ${channel.name} on YouTube?`}
                                                                    dialogDescription="You are about to leave Mediamanager and open this channel's videos on YouTube."
                                                                >
                                                                    {(openDialog) => (
                                                                        <Button
                                                                            type="button"
                                                                            variant="link"
                                                                            className="h-auto min-w-0 max-w-full justify-start whitespace-normal p-0 text-left"
                                                                            onClick={() => openDialog()}
                                                                        >
                                                                            <span className="min-w-0 break-words">{channel.name}</span>
                                                                            <span className="shrink-0 text-muted-foreground">/videos</span>
                                                                        </Button>
                                                                    )}
                                                                </DialogOpenYouTubeLink>
                                                                <span className="flex shrink-0 gap-1">
                                                                    <YouTubeChannelFormDialog
                                                                        artistId={artist.id}
                                                                        channel={channel}
                                                                        isPending={updateYouTubeChannelMutation.isPending}
                                                                        error={updateYouTubeChannelMutation.error?.message}
                                                                        onSave={(channelArtistId, input, onSuccess) => {
                                                                            if (channelArtistId === artist.id) {
                                                                                editYouTubeChannel(channel)(input, onSuccess);
                                                                            }
                                                                        }}
                                                                    />
                                                                    <DeleteYouTubeChannelDialog
                                                                        channel={channel}
                                                                        isPending={deleteYouTubeChannelMutation.isPending}
                                                                        error={deleteYouTubeChannelMutation.error?.message}
                                                                        onDelete={removeYouTubeChannel}
                                                                    />
                                                                </span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                ) : (
                                                    <p className="pt-2 text-sm text-muted-foreground">No YouTube channels added yet.</p>
                                                )}
                                            </CollapsibleContent>
                                        </Collapsible>
                                    </div>
                                    <Separator className="my-3" />
                                    <div className="mb-3 space-y-2">
                                        <h4 className="text-sm font-medium">Videos by year</h4>
                                        {videosByYearContent}
                                    </div>
                                    <div className="mb-2">
                                        <div>
                                            <Collapsible
                                                open={membersExpanded}
                                                onOpenChange={(open) => setExpandedArtistIds((current) => {
                                                    const next = new Set(current);
                                                    if (open) next.add(artist.id);
                                                    else next.delete(artist.id);
                                                    return next;
                                                })}
                                                className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2"
                                            >
                                                <CollapsibleTrigger
                                                    render={
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="-ml-2 justify-start"
                                                            aria-controls={membersId}
                                                        />
                                                    }
                                                >
                                                    {membersExpanded
                                                        ? <ChevronUp aria-hidden="true" />
                                                        : <ChevronDown aria-hidden="true" />}
                                                    Members ({artist.members.length})
                                                </CollapsibleTrigger>
                                                <MemberFormDialog
                                                    artistId={artist.id}
                                                    isPending={createMemberMutation.isPending}
                                                    error={createMemberMutation.error?.message}
                                                    onSave={addMember}
                                                />
                                                <CollapsibleContent id={membersId} keepMounted className="col-span-2 min-w-0">
                                                    {artist.members.length > 0 ? (
                                                        <ul className="grid min-w-0 gap-2 pt-2">
                                                            {artist.members.map((member) => (
                                                                <li key={member.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-md border p-2 text-sm sm:items-center">
                                                                    <span className="min-w-0 break-words">
                                                                        <span className="font-medium">{member.name}</span>
                                                                        <span className="ml-2 text-xs text-muted-foreground">
                                                                            {member.status === "active" ? "Active" : "Former"}
                                                                        </span>
                                                                        {member.aliases.length > 0 && (
                                                                            <span className="ml-2 text-muted-foreground">
                                                                                {member.aliases.join(", ")}
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                    <span className="flex shrink-0 gap-1">
                                                                        <MemberFormDialog
                                                                            artistId={artist.id}
                                                                            member={member}
                                                                            isPending={updateMemberMutation.isPending}
                                                                            error={updateMemberMutation.error?.message}
                                                                            onSave={(memberArtistId, input, onSuccess) => {
                                                                                if (memberArtistId === artist.id) {
                                                                                    editMember(member)(input, onSuccess);
                                                                                }
                                                                            }}
                                                                        />
                                                                        <DeleteMemberDialog
                                                                            member={member}
                                                                            isPending={deleteMemberMutation.isPending}
                                                                            error={deleteMemberMutation.error?.message}
                                                                            onDelete={removeMember}
                                                                        />
                                                                    </span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    ) : (
                                                        <p className="pt-2 text-sm text-muted-foreground">
                                                            No members added yet.
                                                        </p>
                                                    )}
                                                </CollapsibleContent>
                                            </Collapsible>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}
            </div>
        );
    }

    return (
        <section className="space-y-4" aria-labelledby="artists-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
                {selectedArtist ? (
                    <Button type="button" variant="ghost" onClick={() => setSelectedArtistId(null)}>
                        <ArrowLeft aria-hidden="true" />
                        All artists
                    </Button>
                ) : (
                    <>
                        <div>
                            <h2 id="artists-heading" className="text-xl font-semibold">Artists</h2>
                            <p className="text-sm text-muted-foreground">Choose an artist to browse its videos by year.</p>
                        </div>
                        <ArtistFormDialog
                            isPending={createMutation.isPending}
                            error={createMutation.error?.message}
                            onSave={create}
                        />
                    </>
                )}
            </div>
            {!selectedArtist && !isPending && !isError && artists.length > 0 && (
                <div className="relative">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        type="search"
                        aria-label="Search artists"
                        placeholder="Search artists by name or genre"
                        value={artistSearch}
                        onChange={(event) => setArtistSearch(event.target.value)}
                        className="pl-9"
                    />
                </div>
            )}
            {renderArtistList()}
        </section>
    );
}
