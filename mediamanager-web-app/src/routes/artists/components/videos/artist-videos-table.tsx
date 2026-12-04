import { Fragment, useMemo, useState } from "react";
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    CirclePlay,
    ExternalLink,
    Minus,
    Pencil,
    Plus,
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
import type { LinkDetailsInput, LinkDto, HighlightInput } from "@/types/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { DeleteVideoButton } from "./delete-video-button";
import { VideoHighlightDialog } from "./video-highlight-dialog";
import { DeleteVideoHighlightButton } from "./delete-video-highlight-button";
import { VideoInfoDialog } from "./video-info-dialog";
import { VideoHighlightsDialog } from "./video-highlights-dialog";

// Table features configuration for artist videos
const artistVideoTableFeatures = tableFeatures({
    columnFilteringFeature,
    rowSortingFeature,
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    filterFns: { includesString: filterFn_includesString },
});
type ArtistVideoTableFeatures = typeof artistVideoTableFeatures;

interface ArtistVideosTableProps {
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
}

/**
 * Table displaying videos for an artist with sorting, filtering, and inline highlights management.
 * Features collapsible rows, member/keyword filtering, and rating sorting.
 */
export function ArtistVideosTable({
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
}: ArtistVideosTableProps) {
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
                            <VideoInfoDialog link={link} />
                            <VideoHighlightsDialog
                                link={link}
                                saveHighlightPendingLinkId={saveHighlightPendingLinkId}
                                saveHighlightPendingId={saveHighlightPendingId}
                                saveHighlightErrorLinkId={saveHighlightErrorLinkId}
                                saveHighlightErrorId={saveHighlightErrorId}
                                saveHighlightError={saveHighlightError}
                                deleteHighlightPendingLinkId={deleteHighlightPendingLinkId}
                                deleteHighlightPendingId={deleteHighlightPendingId}
                                deleteHighlightErrorLinkId={deleteHighlightErrorLinkId}
                                deleteHighlightErrorId={deleteHighlightErrorId}
                                deleteHighlightError={deleteHighlightError}
                                onSaveHighlight={onSaveHighlight}
                                onDeleteHighlight={onDeleteHighlight}
                            />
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
        onSaveHighlight,
        onDeleteHighlight,
        pendingLinkId,
        updateError,
        updateErrorLinkId,
        updatePendingLinkId,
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
