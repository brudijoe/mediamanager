import { useState } from "react";
import { PendingLabel } from "@/components/common/pending-label";
import { Download } from "lucide-react";
import { AlbumCover } from "@/components/music/album-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Dialog,
    DialogClose,
    DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreateAlbum, useDiscography } from "@/hooks/useAlbums";
import { releaseTypeLabels } from "@/lib/album";
import type { ReleaseDto } from "@/types/types";
import { WarningAlert } from "@/components/common/warning-alert";
import { AddYouTubeChannelDialog } from "../youtube-channel/add-channel-dialog";

type ReleaseRowProps = {
    release: ReleaseDto;
    checked: boolean;
    disabled: boolean;
    onCheckedChange: (checked: boolean) => void;
};

function ReleaseRow({ release, checked, disabled, onCheckedChange }: ReleaseRowProps) {
    const id = `release-${release.browseId}`;

    return (
        <li>
            <Field orientation="horizontal" className="items-center gap-3 py-1.5">
                <Checkbox
                    id={id}
                    checked={checked}
                    // Already saved releases cannot be imported a second time.
                    disabled={disabled || release.imported}
                    onCheckedChange={onCheckedChange}
                />
                <FieldLabel htmlFor={id} className="min-w-0 flex-1 items-center gap-3 font-normal">
                    <AlbumCover coverUrl={release.coverUrl} title={release.title} className="size-10" />
                    <span className="min-w-0 flex-1">
                        <span className="block break-words">{release.title}</span>
                        <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <Badge variant="secondary">{releaseTypeLabels[release.type]}</Badge>
                            {release.releaseYear !== null && <span>{release.releaseYear}</span>}
                            {release.imported && <Badge variant="outline">Imported</Badge>}
                        </span>
                    </span>
                </FieldLabel>
            </Field>
        </li>
    );
}

type ReleaseSectionProps = {
    title: string;
    releases: ReleaseDto[];
    selected: Set<string>;
    disabled: boolean;
    onToggle: (browseId: string, checked: boolean) => void;
};

function ReleaseSection({ title, releases, selected, disabled, onToggle }: ReleaseSectionProps) {
    if (releases.length === 0) {
        return null;
    }

    return (
        <section className="space-y-1">
            <h3 className="text-lg font-semibold">{title}</h3>
            <ul aria-label={title} className="divide-y">
                {releases.map((release) => (
                    <ReleaseRow
                        key={release.browseId}
                        release={release}
                        checked={selected.has(release.browseId)}
                        disabled={disabled}
                        onCheckedChange={(checked) => onToggle(release.browseId, checked)}
                    />
                ))}
            </ul>
        </section>
    );
}

function ReleaseListSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading releases">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
        </div>
    );
}

type ImportReleasesDialogProps = {
    artistId: number;
    artistName: string;
    /** The releases are loaded from the artist's YouTube channel, so without one there is nothing to load. */
    hasYouTubeChannel: boolean;
};

/**
 * Imports releases from the artist's YouTube Music discography.
 * Imported albums start as "To-Listen" on the Music page, already assigned to the artist.
 */
export function ImportReleasesDialog({ artistId, artistName, hasYouTubeChannel }: ImportReleasesDialogProps) {
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(() => new Set());
    // Progress text while importing, e.g. "Importing 2 of 3…".
    const [progress, setProgress] = useState<string | null>(null);
    const [failures, setFailures] = useState<string[]>([]);
    const discography = useDiscography(artistId, open && hasYouTubeChannel);
    const createMutation = useCreateAlbum();
    const isImporting = progress !== null;

    function openDialog(nextOpen: boolean) {
        // Closing in the middle would hide which releases failed.
        if (isImporting) {
            return;
        }
        setOpen(nextOpen);
        if (nextOpen) {
            setSelected(new Set());
            setFailures([]);
        }
    }

    function toggleRelease(browseId: string, checked: boolean) {
        const next = new Set(selected);
        if (checked) {
            next.add(browseId);
        } else {
            next.delete(browseId);
        }
        setSelected(next);
    }

    async function importSelected() {
        const releases = (discography.data ?? []).filter((release) => selected.has(release.browseId));
        const failedMessages: string[] = [];
        const failedIds = new Set<string>();

        // One after another: every import asks YouTube Music for the full album.
        for (const [index, release] of releases.entries()) {
            setProgress(`Importing ${index + 1} of ${releases.length}…`);
            try {
                await createMutation.mutateAsync({ browseId: release.browseId, artistId });
            } catch (error) {
                const message = error instanceof Error ? error.message : "Unknown error";
                failedMessages.push(`${release.title}: ${message}`);
                failedIds.add(release.browseId);
            }
        }

        setProgress(null);
        if (failedIds.size === 0) {
            setOpen(false);
            return;
        }
        // Keep the dialog open with only the failed releases selected, so they can be tried again.
        setFailures(failedMessages);
        setSelected(failedIds);
    }

    const releases = discography.data ?? [];
    const albums = releases.filter((release) => release.type === "album");
    const singlesAndEps = releases.filter((release) => release.type !== "album");

    let content;
    if (!hasYouTubeChannel) {
        // Offered right here, so nobody has to leave the dialog for the channels tab.
        // Once the channel is saved, the artist reloads and the releases load on their own.
        content = (
            <div className="space-y-3">
                <WarningAlert title={`${artistName} has no YouTube channel yet.`}>
                    The releases are loaded from it. Add the channel to continue.
                </WarningAlert>
                <AddYouTubeChannelDialog artistId={artistId} />
            </div>
        );
    } else if (discography.isPending) {
        content = <ReleaseListSkeleton />;
    } else if (discography.isError) {
        content = <FieldError>{discography.error.message}</FieldError>;
    } else if (releases.length === 0) {
        content = <p className="text-sm text-muted-foreground">YouTube Music has no releases for {artistName}.</p>;
    } else {
        content = (
            <div className="grid gap-4">
                <ReleaseSection
                    title="Albums"
                    releases={albums}
                    selected={selected}
                    disabled={isImporting}
                    onToggle={toggleRelease}
                />
                <ReleaseSection
                    title="Singles & EPs"
                    releases={singlesAndEps}
                    selected={selected}
                    disabled={isImporting}
                    onToggle={toggleRelease}
                />
            </div>
        );
    }

    let importLabel = "Import";
    if (selected.size > 0) {
        importLabel = `Import (${selected.size})`;
    }

    return (
        <Dialog open={open} onOpenChange={openDialog}>
            <DialogTrigger
                render={
                    // "Import" alone on phones, so it fits next to "Filters" and the breadcrumb.
                    <Button aria-label="Import releases">
                        <Download aria-hidden="true" />
                        <span className="sm:hidden">Import</span>
                        <span className="hidden sm:inline">Import releases</span>
                    </Button>
                }
            />
            <ScrollableDialogContent
                title="Import releases"
                description="Imported releases are added to To-Listen."
                size="4xl"
                footer={
                    <>
                        <DialogClose
                            disabled={isImporting}
                            render={<Button type="button" variant="outline">Cancel</Button>}
                        />
                        <Button type="button" disabled={selected.size === 0 || isImporting} onClick={importSelected}>
                            <PendingLabel pending={isImporting} label={importLabel} pendingLabel={progress ?? ""} />
                        </Button>
                    </>
                }
            >
                {content}
                {failures.length > 0 && (
                    <FieldError className="space-y-1">
                        <p>These releases could not be imported:</p>
                        <ul className="list-disc pl-5">
                            {failures.map((failure) => <li key={failure} className="break-words">{failure}</li>)}
                        </ul>
                    </FieldError>
                )}
            </ScrollableDialogContent>
        </Dialog>
    );
}
