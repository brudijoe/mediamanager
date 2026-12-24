import { AddButton } from "@/components/common/add-button";
import type { KeywordDto } from "@/api/keywords";
import { useCreateKeyword, useUpdateKeyword } from "@/hooks/useKeywords";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { TagFormDialog } from "./tag-form-dialog";

/** "Add topic" button of a tag page. */
export function AddTagDialog({ group }: { group: TagGroupInfo }) {
    const createTag = useCreateKeyword();
    const updateTag = useUpdateKeyword();

    function save(name: string, existing: KeywordDto | undefined, onSuccess: () => void) {
        if (existing) {
            // Known as another kind: it becomes this one, too, instead of a second tag with one name.
            updateTag.mutate({ id: existing.id, input: { name, groups: [...existing.groups, group.value] } }, { onSuccess });
        } else {
            createTag.mutate({ name, groups: [group.value] }, { onSuccess });
        }
    }

    return (
        <TagFormDialog
            group={group}
            title={`Add ${group.singular}`}
            submitLabel={`Add ${group.singular}`}
            pendingLabel="Adding…"
            trigger={<AddButton label={`Add ${group.singular}`} />}
            isPending={createTag.isPending || updateTag.isPending}
            error={createTag.error?.message ?? updateTag.error?.message}
            onOpen={() => {
                createTag.reset();
                updateTag.reset();
            }}
            onSave={save}
        />
    );
}
