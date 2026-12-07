import { Video } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import {
    useDeleteLink,
    useLinks,
    useRefreshLinkMetadata,
    useUpdateLinkDetails,
} from "@/hooks/useLinks";
import { LinkCard, LinkCardSkeleton } from "@/pages/link-card";

type LinkListProps = {
    // Watched videos are never listed here: they move to their artist page.
    filterStatus: "watching" | "to-watch";
}

export function LinkList({ filterStatus }: LinkListProps) {
    const { data: links = [], dataUpdatedAt, isPending, isError } = useLinks();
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

    const filteredLinks = links.filter((link) => link.status === filterStatus);

    return (
        <section className="space-y-6">
            {filteredLinks.length === 0 ? (
                <EmptyState icon={Video} title="No videos yet" />
            ) : (
                <div className="grid gap-3 md:grid-cols-2">
                    {filteredLinks.map((link) => (
                        <LinkCard
                            key={link.id}
                            link={link}
                            fetchedAt={dataUpdatedAt}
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
