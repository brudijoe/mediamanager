import type { KeywordDto } from "@/api/keywords";
import { DeleteIconButton } from "@/components/common/delete-icon-button";
import { useDeleteKeyword, useUpdateKeyword } from "@/hooks/useKeywords";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { otherGroupLabels } from "./other-group-labels";

/** Trash icon of a tag that nothing uses as this kind, as the last item after edit. */
export function DeleteTagButton({ tag, group }: { tag: KeywordDto; group: TagGroupInfo }) {
    const deleteTag = useDeleteKeyword();
    const updateTag = useUpdateKeyword();
    const otherGroups = tag.groups.filter((item) => item !== group.value);

    let description = `"${tag.name}" is not used by any video or highlight.`;
    if (otherGroups.length > 0) {
        description = `"${tag.name}" is not used as a ${group.singular}. It stays under ${otherGroupLabels(tag, group)}.`;
    }

    async function remove() {
        if (otherGroups.length > 0) {
            await updateTag.mutateAsync({ id: tag.id, input: { name: tag.name, groups: otherGroups } });
        } else {
            await deleteTag.mutateAsync(tag.id);
        }
    }

    return (
        <DeleteIconButton
            thing={group.singular}
            label={`Delete ${tag.name}`}
            description={description}
            isPending={deleteTag.isPending || updateTag.isPending}
            error={deleteTag.error?.message ?? updateTag.error?.message}
            onOpen={() => {
                deleteTag.reset();
                updateTag.reset();
            }}
            onConfirm={remove}
        />
    );
}
