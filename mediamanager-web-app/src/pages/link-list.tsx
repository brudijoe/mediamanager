import { useDeleteLink, useLinks } from "@/hooks/useLinks";
import { LinkCard, LinkCardSkeleton } from "@/pages/link-card";

export function LinkList() {
    const { data: links = [], isPending, isError } = useLinks();
    const deleteMutation = useDeleteLink();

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

    return (
        <div className="grid gap-3 md:grid-cols-2">
            {links.map((link) => (
                <LinkCard
                    key={link.id}
                    link={link}
                    isDeleting={deleteMutation.isPending}
                    onDelete={() => deleteMutation.mutate(link.id)}
                />
            ))}
        </div>
    );
}
