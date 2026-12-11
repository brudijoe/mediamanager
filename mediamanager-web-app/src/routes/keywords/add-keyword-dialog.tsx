import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreateKeyword } from "@/hooks/useKeywords";
import { KeywordFormDialog } from "./keyword-form-dialog";

/** "Add keyword" button of the keywords page. */
export function AddKeywordDialog() {
    const createKeyword = useCreateKeyword();

    return (
        <KeywordFormDialog
            title="Add keyword"
            submitLabel="Add keyword"
            pendingLabel="Adding…"
            trigger={
                <Button size="sm">
                    <Plus aria-hidden="true" />
                    Add keyword
                </Button>
            }
            initialName=""
            isPending={createKeyword.isPending}
            error={createKeyword.isError ? createKeyword.error.message : undefined}
            onOpen={() => createKeyword.reset()}
            onSave={(name, onSuccess) => createKeyword.mutate(name, { onSuccess })}
        />
    );
}
