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
import type { LinkDetailsInput, LinkDto, HighlightInput } from "@/types/types";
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
import { Input } from "@/components/ui/input";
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
}: ArtistVideosTableProps) {
    const [sorting, setSorting] = useState<SortingState>([{ id: "rating", desc: true }]);
    const [search, setSearch] = useState("");
    const [expandedLinkIds, setExpandedLinkIds] = useState<Set<number>>(() => new Set());
    const [editingLinkId, setEditingLinkId] = useState<number | null>(null);
    const columns = useMemo(() => {
        const columnHelper = createColumnHelper<ArtistVideoTableFeatures, LinkDto>();
        return columnHelper.columns([
            columnHelper.accessor((link) => link.description ?? "", {
                id: "description",
                header: "Description",
                cell: ({ row }) => <VideoSummary link={row.original} />,
            }),
            columnHelper.accessor((link) => link.members
                .map((member) => member.artistName && member.artistName !== link.artistName
                    ? `${member.name} · ${member.artistName}`
                    : member.name)
                .join(", "), {
                id: "members",
                header: "Members",
                cell: ({ row }) => <MemberBadges link={row.original} artistMembers={artistMembers} />,
            }),
            columnHelper.accessor((link) => getVideoKeywords(link).join(" "), {
                id: "keywords",
                header: "Keywords",
                cell: ({ row }) => <KeywordBadges artistName={artistName} keywords={getVideoKeywords(row.original)} />,
            }),
            columnHelper.accessor((link) => link.rating ?? 0, {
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
                        // Copy and YouTube are used most, so they stay visible; the rest is in the menu.
                        <div className="flex items-center justify-end gap-1">
                            <CopyLinkButton url={link.url} title={link.title} variant="ghost" />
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
                                        <CirclePlay aria-hidden="true" />
                                    </Button>
                                )}
                            </DialogOpenYouTubeLink>
                            <VideoActionsMenu
                                link={link}
                                onEdit={() => setEditingLinkId(link.id)}
                                isDeleting={pendingLinkId === link.id}
                                deleteError={errorLinkId === link.id ? deleteError : undefined}
                                onDelete={(onSuccess) => onDelete(link.id, onSuccess)}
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
    // Filtering before the table keeps the search rule in one small, testable function.
    const filteredLinks = useMemo(
        () => links.filter((link) => matchesVideoSearch(link, search)),
        [links, search],
    );
    const table = useTable({
        features: artistVideoTableFeatures,
        data: filteredLinks,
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
            <div className="relative w-full min-w-0 max-w-sm">
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                    type="search"
                    aria-label="Filter by members and keywords"
                    placeholder="Filter members and keywords"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full min-w-0 pl-9"
                />
            </div>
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
                        const link = row.original;
                        const highlights = link.highlights ?? [];
                        const expanded = expandedLinkIds.has(link.id);
                        return (
                            <Fragment key={row.id}>
                                <TableRow
                                    data-testid={`artist-video-row-${link.id}`}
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
                                            id={`video-details-${link.id}`}
                                            colSpan={row.getAllCells().length}
                                            className="block whitespace-normal p-0 sm:table-cell sm:p-2"
                                        >
                                            {/* Members and keywords are table columns from `sm` on, so this block is only needed on phones. */}
                                            <dl className="grid min-w-0 grid-cols-2 gap-3 sm:hidden">
                                                <div>
                                                    <dt className="text-xs font-medium text-muted-foreground">Members</dt>
                                                    <dd className="mt-1 min-w-0">
                                                        <MemberBadges link={link} artistMembers={artistMembers} />
                                                    </dd>
                                                </div>
                                                <div>
                                                    <dt className="text-xs font-medium text-muted-foreground">Keywords</dt>
                                                    <dd className="mt-1">
                                                        <KeywordBadges artistName={artistName} keywords={getVideoKeywords(link)} />
                                                    </dd>
                                                </div>
                                            </dl>
                                            <section className="mt-4 border-t pt-3 sm:mt-0 sm:border-t-0 sm:pt-1" aria-label={`${link.title || "Video"} highlights`}>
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
                                                                        {/* On phones the buttons go below the details, so the details get the full card width.
                                                                            items-center: the buttons have no label above them, so top alignment looks off. */}
                                                                        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                                                                            <HighlightDetails highlight={highlight} videoArtistName={link.artistName} />
                                                                            <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                                                                                <DialogOpenYouTubeLink
                                                                                    url={link.url}
                                                                                    timestampInput={{
                                                                                        positionSeconds: highlight.positionSeconds,
                                                                                        durationSeconds: link.durationSeconds,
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
                                                                                        <TimestampButton
                                                                                            time={formatYouTubeTimestamp(highlight.positionSeconds)}
                                                                                            label={`Open ${highlight.description} at ${formatYouTubeTimestamp(highlight.positionSeconds)} on YouTube`}
                                                                                            title="Open or save timestamp on YouTube"
                                                                                            onClick={() => openDialog({ withTimestamp: true })}
                                                                                        />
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
