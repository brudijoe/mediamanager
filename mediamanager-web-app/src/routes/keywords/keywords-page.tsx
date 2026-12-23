import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { Toolbar } from "@/components/layout/toolbar";
import { AddKeywordDialog } from "./add-keyword-dialog";
import { KeywordTable } from "./keyword-table";

/**
 * Keyword list for videos and highlights: add, rename and delete keywords.
 * This is for /keywords
 */
export function KeywordsPage() {
    return (
        <section className="space-y-3">
            {/* A breadcrumb like on a keyword's page, so "Keywords" stays the same when "› funny" joins it.
                One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">Keywords</h1>
                <Toolbar action={<AddKeywordDialog />}>
                    <DetailBreadcrumb parents={[]} current="Keywords" />
                </Toolbar>
            </div>
            <KeywordTable />
        </section>
    );
}
