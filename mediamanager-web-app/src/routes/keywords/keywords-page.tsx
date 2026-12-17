import { PageHeader } from "@/components/layout/page-header";
import { useKeywords } from "@/hooks/useKeywords";
import { AddKeywordDialog } from "./add-keyword-dialog";
import { KeywordTable } from "./keyword-table";

/**
 * Keyword list for videos and highlights: add, rename and delete keywords.
 * This is for /keywords
 */
export function KeywordsPage() {
    // The same query as the table, so this does not load the keywords twice.
    const { data: keywords } = useKeywords();

    return (
        <section className="space-y-3">
            <PageHeader title="Keywords" count={keywords?.length} action={<AddKeywordDialog />} />
            <KeywordTable />
        </section>
    );
}
