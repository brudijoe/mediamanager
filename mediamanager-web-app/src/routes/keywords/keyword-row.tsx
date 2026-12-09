import type { KeywordDto } from "@/api/keywords";
import { TableCell, TableRow } from "@/components/ui/table";
import { EditKeywordDialog } from "./edit-keyword-dialog";

function usageLabel(keyword: KeywordDto) {
    return `${keyword.videoCount} videos · ${keyword.highlightCount} highlights`;
}

// Deleting keywords is turned off on purpose while the existing videos are still
// being tagged. It can come back once the keyword list has settled.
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
            <TableCell className="text-right">
                <EditKeywordDialog keyword={keyword} />
            </TableCell>
        </TableRow>
    );
}
