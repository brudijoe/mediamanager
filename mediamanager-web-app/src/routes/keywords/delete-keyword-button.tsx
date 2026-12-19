import type { KeywordDto } from "@/api/keywords";
import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { useDeleteKeyword } from "@/hooks/useKeywords";

/** Trash icon of an unused keyword row, as the last item after edit. */
export function DeleteKeywordButton({ keyword }: { keyword: KeywordDto }) {
    const deleteMutation = useDeleteKeyword();

    return (
        <DeleteIconButton
            thing="keyword"
            label={`Delete ${keyword.name}`}
            description={`"${keyword.name}" is not used by any video or highlight.`}
            isPending={deleteMutation.isPending}
            error={deleteMutation.error?.message}
            onOpen={() => deleteMutation.reset()}
            onConfirm={() => deleteMutation.mutateAsync(keyword.id)}
        />
    );
}
