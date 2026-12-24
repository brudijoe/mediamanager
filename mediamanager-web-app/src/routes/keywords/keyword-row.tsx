import { Link } from "react-router";
import type { KeywordDto } from "@/api/keywords";
import { MetaLine } from "@/components/common/meta-line";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { countLabel } from "@/lib/count-label";
import { keywordGroupNames } from "@/lib/keyword-groups";
import { keywordPath } from "@/lib/slug";
import { DeleteKeywordButton } from "./delete-keyword-button";
import { EditKeywordDialog } from "./edit-keyword-dialog";

// Only unused keywords can be deleted (ADR 0015): deleting a used one would
// silently change videos and highlights.
export function KeywordRow({ keyword }: { keyword: KeywordDto }) {
    return (
        <TableRow>
            <TableCell className="whitespace-normal">
                {/* Opens the page with everything that uses it. A long name wraps inside the badge. */}
                <Badge
                    variant="secondary"
                    className="h-auto max-w-full shrink py-px whitespace-normal"
                    render={<Link to={keywordPath(keyword.name)} />}
                >
                    <span className="min-w-0 break-words">{keyword.name}</span>
                </Badge>
                {/* On small screens the count columns are hidden, so the counts sit below the name. */}
                <div className="mt-1 sm:hidden">
                    <MetaLine
                        items={[
                            countLabel(keyword.videoCount, "video", "videos"),
                            countLabel(keyword.highlightCount, "highlight", "highlights"),
                            keywordGroupNames(keyword.groups),
                        ]}
                    />
                </div>
            </TableCell>
            <TableCell className="hidden md:table-cell">{keywordGroupNames(keyword.groups)}</TableCell>
            <TableCell className="hidden text-center tabular-nums sm:table-cell">{keyword.videoCount}</TableCell>
            <TableCell className="hidden text-center tabular-nums sm:table-cell">{keyword.highlightCount}</TableCell>
            <TableCell>
                <div className="flex justify-end gap-1">
                    <EditKeywordDialog keyword={keyword} />
                    {keyword.videoCount === 0 && keyword.highlightCount === 0 && (
                        <DeleteKeywordButton keyword={keyword} />
                    )}
                </div>
            </TableCell>
        </TableRow>
    );
}
