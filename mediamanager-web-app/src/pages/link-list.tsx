import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
    useDeleteLink,
    useLinks,
    useRefreshLinkMetadata,
    useUpdateLinkDetails,
} from "@/hooks/useLinks";
import { LinkCard, LinkCardSkeleton } from "@/pages/link-card";

interface LinkListProps {
    /**
     * Optional filter to show only links with this status.
     * If not provided, shows all statuses (excluding "watched").
     */
    filterStatus?: "watching" | "to-watch" | "watched";
}

export function LinkList({ filterStatus }: LinkListProps) {
    const [search, setSearch] = useState("");
    const { data: links = [], isPending, isError } = useLinks();
    const deleteMutation = useDeleteLink();
    const refreshMutation = useRefreshLinkMetadata();
    const updateDetailsMutation = useUpdateLinkDetails();

    if (isPending) {
        return (
            <div className="grid gap-3 md:grid-cols-2" role="status" aria-label="Loading links">
                <LinkCardSkeleton />
                <LinkCardSkeleton />
            </div>
        );
    }

    if (isError) {
        const message = "The links could not be loaded.";
        return <div className="rounded-xl border p-4 text-sm">{message}</div>;
    }

    const normalizedSearch = search.trim().toLocaleLowerCase();
    
    // If filterStatus is provided, only show that status. Otherwise, exclude "watched".
    const baseFilter = (link: typeof links[0]) =>
        filterStatus ? link.status === filterStatus : link.status !== "watched";
    
    const filteredLinks = links.filter(baseFilter).filter((link) => {
        const searchableText = [
            link.title,
            link.description,
            link.url,
            link.publishedAt,
            link.rating?.toString(),
            link.status,
            link.channelName,
            link.artistName,
            link.artistGenre,
            ...link.members.flatMap((member) => [member.name, ...member.aliases, member.artistName]),
        ]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase();
        return searchableText.includes(normalizedSearch);
    });

    // When filterStatus is set, we don't show status sections - just the videos
    if (filterStatus) {
        return (
            <section className="space-y-6">
                <div className="relative">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        type="search"
                        aria-label="Search videos"
                        placeholder="Search title, artist, channel, or member"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        className="pl-9"
                    />
                </div>
                {filteredLinks.length === 0 ? (
                    <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                        No videos match your search.
                    </p>
                ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                        {filteredLinks.map((link) => (
                            <LinkCard
                                key={link.id}
                                link={link}
                                isDeleting={deleteMutation.isPending}
                                isRefreshing={refreshMutation.isPending && refreshMutation.variables === link.id}
                                refreshError={refreshMutation.variables === link.id
                                    ? refreshMutation.error?.message ?? null
                                    : null}
                                isSavingDetails={updateDetailsMutation.isPending && updateDetailsMutation.variables?.id === link.id}
                                detailsError={updateDetailsMutation.variables?.id === link.id
                                    ? updateDetailsMutation.error?.message ?? null
                                    : null}
                                onDelete={() => deleteMutation.mutate(link.id)}
                                onRefresh={() => refreshMutation.mutate(link.id)}
                                onSaveDetails={(details, onSuccess) => updateDetailsMutation.mutate(
                                    { id: link.id, details },
                                    { onSuccess },
                                )}
                            />
                        ))}
                    </div>
                )}
            </section>
        );
    }

    // Original behavior: show all statuses with sections
    const statuses = [
        { value: "watching", label: "Watching" },
        { value: "to-watch", label: "To-Watch" },
    ] as const;
    let emptyMessage = "";
    if (links.length === 0) emptyMessage = "No links added yet.";
    else if (links.some((link) => link.status !== "watched")) emptyMessage = "No videos match your search.";
    else emptyMessage = "No videos to watch. Add a link to get started.";

    return (
        <section className="space-y-6" aria-labelledby="videos-heading">
            <div className="space-y-1">
                <h2 id="videos-heading" className="text-xl font-semibold">Videos</h2>
                <p className="text-sm text-muted-foreground">Links stay here until you mark them as watched.</p>
            </div>
            <div className="relative">
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                    type="search"
                    aria-label="Search videos"
                    placeholder="Search title, artist, channel, or member"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="pl-9"
                />
            </div>
            {filteredLinks.length === 0 ? (
                <p className="rounded-xl border p-4 text-sm text-muted-foreground">{emptyMessage}</p>
            ) : (
                <div className="space-y-6">
                    {statuses.map(({ value, label }) => {
                        const statusLinks = filteredLinks.filter((link) => link.status === value);
                        return (
                            <section key={value} className="space-y-3" aria-labelledby={`status-${value}`}>
                                <h3 id={`status-${value}`} className="text-lg font-medium">
                                    {label} <span className="text-sm text-muted-foreground">({statusLinks.length})</span>
                                </h3>
                                {statusLinks.length > 0 ? (
                                    <div className="grid gap-3 md:grid-cols-2">
                                        {statusLinks.map((link) => (
                                            <LinkCard
                                                key={link.id}
                                                link={link}
                                                isDeleting={deleteMutation.isPending}
                                                isRefreshing={refreshMutation.isPending && refreshMutation.variables === link.id}
                                                refreshError={refreshMutation.variables === link.id
                                                    ? refreshMutation.error?.message ?? null
                                                    : null}
                                                isSavingDetails={updateDetailsMutation.isPending && updateDetailsMutation.variables?.id === link.id}
                                                detailsError={updateDetailsMutation.variables?.id === link.id
                                                    ? updateDetailsMutation.error?.message ?? null
                                                    : null}
                                                onDelete={() => deleteMutation.mutate(link.id)}
                                                onRefresh={() => refreshMutation.mutate(link.id)}
                                                onSaveDetails={(details, onSuccess) => updateDetailsMutation.mutate(
                                                    { id: link.id, details },
                                                    { onSuccess },
                                                )}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                                        No videos in {label.toLocaleLowerCase()}.
                                    </p>
                                )}
                            </section>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
