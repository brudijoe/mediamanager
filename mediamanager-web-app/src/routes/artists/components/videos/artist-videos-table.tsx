import { Fragment, useMemo, useState } from "react";
import {
    CirclePlay,
    Minus,
    Plus,
    Search,
} from "lucide-react";
import {
    createColumnHelper,
    createSortedRowModel,
    rowSortingFeature,
    tableFeatures,
    useTable,
    type SortingState,
} from "@tanstack/react-table";
import type { VideoDetailsInput, VideoDto, HighlightInput } from "@/types/types";
import type { MemberDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { cn } from "cn";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { getVideoKeywords } from "@/lib/video-keywords";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { TimestampButton } from "@/components/common/timestamp-button";
import { RatingBadge } from "@/components/common/rating-badge";
import { SortButton, type SortDirection } from "@/components/common/sort-button";
import { VideoHighlightDialog } from "./video-highlight-dialog";
import { DeleteVideoHighlightButton } from "./delete-video-highlight-button";
import { VideoActionsMenu } from "./video-actions-menu";
import { HighlightDetails } from "./highlight-details";
import { MemberBadges } from "./member-badges";
import { KeywordBadges } from "./keyword-badges";
import { VideoSummary } from "./video-summary";
import { matchesVideoSearch } from "./video-search";
import { FieldError } from "@/components/ui/field";

// Table features configuration for artist videos
const artistVideoTableFeatures = tableFeatures({
    rowSortingFeature,
    sortedRowModel: createSortedRowModel(),
});
type ArtistVideoTableFeatures = typeof artistVideoTableFeatures;

type ArtistVideosTableProps = {
    artistName: string;
    artistMembers: MemberDto[];
    /** The year these videos are from, e.g. "2026" or "Unknown year". Leave it out for all videos. */
    year?: string;
    videos: VideoDto[];
    pendingVideoId?: number;
    errorVideoId?: number;
    deleteError?: string;
    updatePendingVideoId?: number;
    updateErrorVideoId?: number;
    updateError?: string;
    saveHighlightPendingVideoId?: number;
    saveHighlightPendingId?: number;
    saveHighlightErrorVideoId?: number;
    saveHighlightErrorId?: number;
    saveHighlightError?: string;
    deleteHighlightPendingVideoId?: number;
    deleteHighlightPendingId?: number;
    deleteHighlightErrorVideoId?: number;
    deleteHighlightErrorId?: number;
    deleteHighlightError?: string;
    onDelete: (id: number, onSuccess: () => void) => void;
    onUpdate: (id: number, details: VideoDetailsInput, onSuccess: () => void) => void;
    onSaveHighlight: (
        videoId: number,
        highlightId: number | undefined,
        input: HighlightInput,
        onSuccess: () => void,
    ) => void;
    onDeleteHighlight: (videoId: number, highlightId: number, onSuccess: () => void) => void;
}

/**
 * On mobile each row becomes a video card like on the Videos page:
 * thumbnail and description on top, then rating (left) and the buttons (right) in one row.
 * From `sm` on the cells are normal table cells again.
 */
function getCellClassName(columnId: string) {
    if (columnId === "members" || columnId === "keywords") {
        return "hidden whitespace-normal sm:table-cell";
    }
    if (columnId === "description") {
        return "col-span-3 block min-w-0 whitespace-normal p-0 sm:table-cell sm:p-2";
    }
    if (columnId === "rating") {
        return "col-start-1 row-start-2 block p-0 sm:table-cell sm:p-2";
    }
    if (columnId === "details") {
        return "col-start-2 row-start-2 block p-0 sm:table-cell sm:p-2";
    }
    return "col-start-3 row-start-2 block p-0 sm:table-cell sm:p-2";
}

// The card border is a ring (like shadcn's Card), because the table removes the border of the last row.
// It is drawn inside the row, because the table's scroll container would cut off an outer ring.
// The row highlight (hover/open details) is only kept from `sm` on: on a phone it would color
// just the top part of an open card, so card and details would look like two separate boxes.
const mobileCardClassName = cn(
    "rounded-xl ring-1 ring-foreground/10 ring-inset sm:rounded-none sm:ring-0",
    "hover:bg-transparent has-aria-expanded:bg-transparent sm:hover:bg-muted/50 sm:has-aria-expanded:bg-muted/50",
);

/**
 * Table displaying videos for an artist with sorting, filtering, and inline highlights management.
 * Features collapsible rows, one search over members and keywords, and rating sorting.
 */
export function ArtistVideosTable({
    artistName,
    artistMembers,
    year,
    videos,
    pendingVideoId,
    errorVideoId,
    deleteError,
    updatePendingVideoId,
    updateErrorVideoId,
    updateError,
    saveHighlightPendingVideoId,
    saveHighlightPendingId,
    saveHighlightErrorVideoId,
    saveHighlightErrorId,
    saveHighlightError,
    deleteHighlightPendingVideoId,
    deleteHighlightPendingId,
    deleteHighlightErrorVideoId,
    deleteHighlightErrorId,
    deleteHighlightError,
    onDelete,
    onUpdate,
    onSaveHighlight,
    onDeleteHighlight,
}: ArtistVideosTableProps) {
    const [sorting, setSorting] = useState<SortingState>([{ id: "rating", desc: true }]);
    const [search, setSearch] = useState("");
    const [expandedVideoIds, setExpandedVideoIds] = useState<Set<number>>(() => new Set());
    const [editingVideoId, setEditingVideoId] = useState<number | null>(null);
    const columns = useMemo(() => {
        const columnHelper = createColumnHelper<ArtistVideoTableFeatures, VideoDto>();
        return columnHelper.columns([
            columnHelper.accessor((video) => video.description ?? "", {
                id: "description",
                header: "Description",
                cell: ({ row }) => <VideoSummary video={row.original} />,
            }),
            columnHelper.accessor((video) => video.members
                .map((member) => member.artistName && member.artistName !== video.artistName
                    ? `${member.name} · ${member.artistName}`
                    : member.name)
                .join(", "), {
                id: "members",
                header: "Members",
                cell: ({ row }) => <MemberBadges video={row.original} artistMembers={artistMembers} />,
            }),
            columnHelper.accessor((video) => getVideoKeywords(video).join(" "), {
                id: "keywords",
                header: "Keywords",
                cell: ({ row }) => <KeywordBadges artistName={artistName} keywords={getVideoKeywords(row.original)} />,
            }),
            columnHelper.accessor((video) => video.rating ?? 0, {
                id: "rating",
                header: ({ column }) => {
                    const sort = column.getIsSorted();
                    let direction: SortDirection | null = null;
                    if (sort === "asc" || sort === "desc") {
                        direction = sort;
                    }
                    let nextDirection: SortDirection = "asc";
                    if (sort === "asc") {
                        nextDirection = "desc";
                    }
                    return (
                        <SortButton
                            label="Rating"
                            direction={direction}
                            nextDirection={nextDirection}
                            onClick={() => column.toggleSorting(sort === "asc")}
                        />
                    );
                },
                cell: ({ row }) => <RatingBadge rating={row.original.rating} />,
            }),
            columnHelper.display({
                id: "details",
                header: () => <span className="sr-only">Video details</span>,
                cell: ({ row }) => {
                    const video = row.original;
                    const expanded = expandedVideoIds.has(video.id);
                    return (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`${expanded ? "Hide" : "Show"} details for ${video.title || "video"}`}
                            title={`${expanded ? "Hide" : "Show"} video details`}
                            aria-expanded={expanded}
                            aria-controls={`video-details-${video.id}`}
                            onClick={() => setExpandedVideoIds((current) => {
                                const next = new Set(current);
                                if (next.has(video.id)) next.delete(video.id);
                                else next.add(video.id);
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
                    const video = row.original;
                    return (
                        // Copy and YouTube are used most, so they stay visible; the rest is in the menu.
                        <div className="flex items-center justify-end gap-1">
                            <CopyLinkButton url={video.url} title={video.title} variant="ghost" />
                            {editingVideoId === video.id && (
                                <DialogVideoDetails
                                    video={video}
                                    open
                                    showStatus={false}
                                    onOpenChange={(open) => {
                                        if (!open) setEditingVideoId(null);
                                    }}
                                    isPending={updatePendingVideoId === video.id}
                                    error={updateErrorVideoId === video.id ? updateError : undefined}
                                    onSave={(details, onSuccess) => onUpdate(video.id, details, onSuccess)}
                                />
                            )}
                            <DialogOpenYouTubeLink url={video.url}>
                                {(openDialog) => (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Open ${video.title || "video"} on YouTube`}
                                        title="Open on YouTube"
                                        onClick={() => openDialog()}
                                    >
                                        <CirclePlay aria-hidden="true" />
                                    </Button>
                                )}
                            </DialogOpenYouTubeLink>
                            <VideoActionsMenu
                                video={video}
                                onEdit={() => setEditingVideoId(video.id)}
                                isDeleting={pendingVideoId === video.id}
                                deleteError={errorVideoId === video.id ? deleteError : undefined}
                                onDelete={(onSuccess) => onDelete(video.id, onSuccess)}
                            />
                        </div>
                    );
                },
            }),
        ]);
    }, [
        artistMembers,
        artistName,
        deleteError,
        errorVideoId,
        expandedVideoIds,
        editingVideoId,
        onDelete,
        onUpdate,
        pendingVideoId,
        updateError,
        updateErrorVideoId,
        updatePendingVideoId,
    ]);
    // Filtering before the table keeps the search rule in one small, testable function.
    const filteredVideos = useMemo(
        () => videos.filter((video) => matchesVideoSearch(video, search)),
        [videos, search],
    );
    const table = useTable({
        features: artistVideoTableFeatures,
        data: filteredVideos,
        columns,
        onSortingChange: setSorting,
        state: { sorting },
    });
    const rows = table.getRowModel().rows;
    let tableLabel = `All ${artistName} videos`;
    if (year !== undefined) {
        tableLabel = `${artistName} videos from ${year}`;
    }

    return (
        <div className="mt-3 min-w-0 max-w-full space-y-3">
            <InputGroup className="max-w-sm">
                <InputGroupInput
                    type="search"
                    aria-label="Filter by members and keywords"
                    placeholder="Filter members and keywords"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <InputGroupAddon>
                    <Search aria-hidden="true" />
                </InputGroupAddon>
            </InputGroup>
            <Table aria-label={tableLabel}>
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
                <TableBody className="grid min-w-0 gap-3 sm:table-row-group">
                    {rows.length > 0 ? rows.map((row) => {
                        const video = row.original;
                        const highlights = video.highlights ?? [];
                        const expanded = expandedVideoIds.has(video.id);
                        return (
                            <Fragment key={row.id}>
                                <TableRow
                                    data-testid={`artist-video-row-${video.id}`}
                                    className={cn(
                                        "grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-1 gap-y-3 border-0 p-3 sm:table-row sm:border-b sm:p-0",
                                        mobileCardClassName,
                                        // The open details continue the same card below.
                                        expanded && "rounded-b-none",
                                    )}
                                >
                                    {row.getAllCells().map((cell) => (
                                        <TableCell
                                            key={cell.id}
                                            className={getCellClassName(cell.column.id)}
                                        >
                                            <table.FlexRender cell={cell} />
                                        </TableCell>
                                    ))}
                                </TableRow>
                                {expanded && (
                                    <TableRow
                                        className={cn(
                                            // -13px = the 12px list gap plus 1px, so both rings overlap into one divider line.
                                            "-mt-[13px] block min-w-0 border-0 p-3 sm:mt-0 sm:table-row sm:border-b sm:p-0",
                                            mobileCardClassName,
                                            // After the card classes, otherwise cn() drops it in favor of `rounded-xl`.
                                            "rounded-t-none",
                                        )}
                                    >
                                        <TableCell
                                            id={`video-details-${video.id}`}
                                            colSpan={row.getAllCells().length}
                                            className="block whitespace-normal p-0 sm:table-cell sm:p-2"
                                        >
                                            {/* Members and keywords are table columns from `sm` on, so this block is only needed on phones. */}
                                            <dl className="grid min-w-0 grid-cols-2 gap-3 sm:hidden">
                                                <div>
                                                    <dt className="text-xs font-medium text-muted-foreground">Members</dt>
                                                    <dd className="mt-1 min-w-0">
                                                        <MemberBadges video={video} artistMembers={artistMembers} />
                                                    </dd>
                                                </div>
                                                <div>
                                                    <dt className="text-xs font-medium text-muted-foreground">Keywords</dt>
                                                    <dd className="mt-1">
                                                        <KeywordBadges artistName={artistName} keywords={getVideoKeywords(video)} />
                                                    </dd>
                                                </div>
                                            </dl>
                                            <section className="mt-4 border-t pt-3 sm:mt-0 sm:border-t-0 sm:pt-1" aria-label={`${video.title || "Video"} highlights`}>
                                                <div className="mb-3 flex items-center justify-between gap-2">
                                                    <h4 className="text-sm font-medium">
                                                        Highlights ({highlights.length}/100)
                                                    </h4>
                                                    <VideoHighlightDialog
                                                        video={video}
                                                        disabled={highlights.length >= 100}
                                                        isPending={saveHighlightPendingVideoId === video.id
                                                            && saveHighlightPendingId === undefined}
                                                        error={saveHighlightErrorVideoId === video.id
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
                                                                const isSaving = saveHighlightPendingVideoId === video.id
                                                                    && saveHighlightPendingId === highlight.id;
                                                                const saveError = saveHighlightErrorVideoId === video.id
                                                                    && saveHighlightErrorId === highlight.id
                                                                    ? saveHighlightError
                                                                    : undefined;
                                                                const isDeleting = deleteHighlightPendingVideoId === video.id
                                                                    && deleteHighlightPendingId === highlight.id;
                                                                const deleteError = deleteHighlightErrorVideoId === video.id
                                                                    && deleteHighlightErrorId === highlight.id
                                                                    ? deleteHighlightError
                                                                    : undefined;
                                                                return (
                                                                    <li key={highlight.id} className="rounded-lg border p-3">
                                                                        {/* On phones the buttons go below the details, so the details get the full card width.
                                                                            items-center: the buttons have no label above them, so top alignment looks off. */}
                                                                        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                                                                            <HighlightDetails highlight={highlight} videoArtistName={video.artistName} />
                                                                            <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                                                                                <DialogOpenYouTubeLink
                                                                                    url={video.url}
                                                                                    timestampInput={{
                                                                                        positionSeconds: highlight.positionSeconds,
                                                                                        durationSeconds: video.durationSeconds,
                                                                                        isSaving,
                                                                                        error: saveError ?? null,
                                                                                        onSave: (positionSeconds, onSuccess) => onSaveHighlight(
                                                                                            video.id,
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
                                                                                        <TimestampButton
                                                                                            time={formatYouTubeTimestamp(highlight.positionSeconds)}
                                                                                            label={`Open ${highlight.description} at ${formatYouTubeTimestamp(highlight.positionSeconds)} on YouTube`}
                                                                                            title="Open or save time on YouTube"
                                                                                            onClick={() => openDialog({ withTimestamp: true })}
                                                                                        />
                                                                                    )}
                                                                                </DialogOpenYouTubeLink>
                                                                                <VideoHighlightDialog
                                                                                    video={video}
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
                                                                                        video.id,
                                                                                        highlight.id,
                                                                                        onSuccess,
                                                                                    )}
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                        {saveError && <FieldError className="mt-2">{saveError}</FieldError>}
                                                                        {deleteError && <FieldError className="mt-2">{deleteError}</FieldError>}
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
