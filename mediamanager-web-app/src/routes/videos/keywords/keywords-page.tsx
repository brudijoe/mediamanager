import { PageHeader } from "@/components/layout/page-header";
import { AddKeywordDialog } from "./add-keyword-dialog";
import { KeywordTable } from "./keyword-table";

/**
 * Keyword list for videos and highlights: add, rename and delete keywords.
 * This is for /videos/keywords
 */
export function KeywordsPage() {
    return (
        <section className="space-y-6">
            <PageHeader title="Keywords" action={<AddKeywordDialog />} />
            <KeywordTable />
        </section>
    );
}
