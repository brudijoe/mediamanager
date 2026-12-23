import type { KeywordDto } from "@/api/keywords";
import { TableCell, TableRow } from "@/components/ui/table";
import { countLabel } from "@/lib/count-label";
import { DeleteKeywordButton } from "./delete-keyword-button";
import { EditKeywordDialog } from "./edit-keyword-dialog";

function usageLabel(keyword: KeywordDto) {
    return `${countLabel(keyword.videoCount, "video", "videos")} · ${countLabel(keyword.highlightCount, "highlight", "highlights")}`;
}

// Only unused keywords can be deleted (ADR 0015): deleting a used one would
// silently change videos and highlights.
export function KeywordRow({ keyword }: { keyword: KeywordDto }) {
    return (
        <TableRow>
            <TableCell className="whitespace-normal">
                <span className="block break-words">{keyword.name}</span>
                {/* On small screens the count columns are hidden, so the counts sit below the name. */}
                <span className="mt-1 block text-xs text-muted-foreground sm:hidden">{usageLabel(keyword)}</span>
            </TableCell>
            <TableCell className="hidden tabular-nums sm:table-cell">{keyword.videoCount}</TableCell>
            <TableCell className="hidden tabular-nums sm:table-cell">{keyword.highlightCount}</TableCell>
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
