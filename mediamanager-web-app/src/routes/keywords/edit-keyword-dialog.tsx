import { Pencil } from "lucide-react";
import type { KeywordDto } from "@/api/keywords";
import { Button } from "@/components/ui/button";
import { useRenameKeyword } from "@/hooks/useKeywords";
import { KeywordFormDialog } from "./keyword-form-dialog";

/** Pencil button of a keyword row. Renaming also renames the keyword on every video and highlight. */
export function EditKeywordDialog({ keyword }: { keyword: KeywordDto }) {
    const renameKeyword = useRenameKeyword();

    return (
        <KeywordFormDialog
            title="Edit keyword"
            submitLabel="Rename keyword"
            pendingLabel="Renaming…"
            trigger={
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${keyword.name}`}>
                    <Pencil aria-hidden="true" />
                </Button>
            }
            initialName={keyword.name}
            isPending={renameKeyword.isPending}
            error={renameKeyword.isError ? renameKeyword.error.message : undefined}
            onOpen={() => renameKeyword.reset()}
            onSave={(name, onSuccess) => renameKeyword.mutate({ id: keyword.id, name }, { onSuccess })}
        />
    );
}
