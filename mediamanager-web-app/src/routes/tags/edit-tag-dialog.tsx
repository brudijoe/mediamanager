import { Pencil } from "lucide-react";
import type { KeywordDto } from "@/api/keywords";
import { Button } from "@/components/ui/button";
import { useUpdateKeyword } from "@/hooks/useKeywords";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { TagFormDialog } from "./tag-form-dialog";

/** Pencil button of a tag's row. Renaming also renames it on every video and highlight. */
export function EditTagDialog({ tag, group }: { tag: KeywordDto; group: TagGroupInfo }) {
    const updateTag = useUpdateKeyword();

    return (
        <TagFormDialog
            group={group}
            title={`Edit ${group.singular}`}
            submitLabel={`Save ${group.singular}`}
            pendingLabel="Saving…"
            trigger={
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${tag.name}`}>
                    <Pencil aria-hidden="true" />
                </Button>
            }
            tag={tag}
            isPending={updateTag.isPending}
            error={updateTag.error?.message}
            onOpen={() => updateTag.reset()}
            onSave={(name, _existing, onSuccess) => updateTag.mutate({ id: tag.id, input: { name, groups: tag.groups } }, { onSuccess })}
        />
    );
}
