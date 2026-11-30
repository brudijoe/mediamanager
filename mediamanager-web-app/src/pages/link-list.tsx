import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useDeleteLink, useLinks, useRefreshLinkMetadata } from "@/hooks/useLinks";
import { LinkCard, LinkCardSkeleton } from "@/pages/link-card";

export function LinkList() {
    const [search, setSearch] = useState("");
    const { data: links = [], isPending, isError } = useLinks();
    const deleteMutation = useDeleteLink();
    const refreshMutation = useRefreshLinkMetadata();

    if (isPending) {
        return (
            <div className="grid gap-3 md:grid-cols-2" role="status" aria-label="Loading links">
                <LinkCardSkeleton />
                <LinkCardSkeleton />
            </div>
        );
    }

    if (isError || links.length === 0) {
        const message = isError ? "The links could not be loaded." : "No links added yet.";
        return <div className="rounded-xl border p-4 text-sm">{message}</div>;
    }

    const normalizedSearch = search.trim().toLocaleLowerCase();
    const filteredLinks = links.filter((link) => {
        const searchableText = [
            link.title,
            link.url,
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

    return (
        <div className="space-y-4">
            <Input
                type="search"
                aria-label="Search videos"
                placeholder="Search title, artist, channel, or member"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
            />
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
                            onDelete={() => deleteMutation.mutate(link.id)}
                            onRefresh={() => refreshMutation.mutate(link.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
