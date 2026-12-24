import { Pencil } from "lucide-react";
import type { KeywordDto } from "@/api/keywords";
import { Button } from "@/components/ui/button";
import { useUpdateKeyword } from "@/hooks/useKeywords";
import { KeywordFormDialog } from "./keyword-form-dialog";

/** Pencil button of a keyword row. Renaming also renames the keyword on every video and highlight. */
export function EditKeywordDialog({ keyword }: { keyword: KeywordDto }) {
    const updateKeyword = useUpdateKeyword();

    return (
        <KeywordFormDialog
            title="Edit keyword"
            submitLabel="Save keyword"
            pendingLabel="Saving…"
            trigger={
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${keyword.name}`}>
                    <Pencil aria-hidden="true" />
                </Button>
            }
            keyword={keyword}
            isPending={updateKeyword.isPending}
            error={updateKeyword.isError ? updateKeyword.error.message : undefined}
            onOpen={() => updateKeyword.reset()}
            onSave={(input, onSuccess) => updateKeyword.mutate({ id: keyword.id, input }, { onSuccess })}
        />
    );
}
