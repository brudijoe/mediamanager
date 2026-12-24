import { Link } from "react-router";
import type { KeywordDto } from "@/api/keywords";
import { MetaLine } from "@/components/common/meta-line";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { countLabel } from "@/lib/count-label";
import { tagPath } from "@/lib/slug";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { DeleteTagButton } from "./delete-tag-button";
import { EditTagDialog } from "./edit-tag-dialog";

type TagRowProps = {
    /** With the counts of this kind only. */
    tag: KeywordDto;
    group: TagGroupInfo;
};

// Only unused tags can be deleted (ADR 0015): deleting a used one would
// silently change videos and highlights.
export function TagRow({ tag, group }: TagRowProps) {
    const counts = { videos: tag.videoCount, highlights: tag.highlightCount };
    const countLabels = {
        videos: countLabel(tag.videoCount, "video", "videos"),
        highlights: countLabel(tag.highlightCount, "highlight", "highlights"),
    };

    return (
        <TableRow>
            <TableCell className="whitespace-normal">
                {/* Opens the page with everything that uses it. A long name wraps inside the badge. */}
                <Badge
                    variant="secondary"
                    className="h-auto max-w-full shrink py-px whitespace-normal"
                    render={<Link to={tagPath(group.value, tag.name)} />}
                >
                    <span className="min-w-0 break-words">{tag.name}</span>
                </Badge>
                {/* On small screens the count columns are hidden, so the counts sit below the name. */}
                <div className="mt-1 sm:hidden">
                    <MetaLine items={group.countColumns.map((column) => countLabels[column])} />
                </div>
            </TableCell>
            {group.countColumns.map((column) => (
                <TableCell key={column} className="hidden text-center tabular-nums sm:table-cell">{counts[column]}</TableCell>
            ))}
            <TableCell>
                <div className="flex justify-end gap-1">
                    <EditTagDialog tag={tag} group={group} />
                    {tag.videoCount === 0 && tag.highlightCount === 0 && <DeleteTagButton tag={tag} group={group} />}
                </div>
            </TableCell>
        </TableRow>
    );
}
