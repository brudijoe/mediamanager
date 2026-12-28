import { Link } from "react-router";
import { RatingBadge } from "@/components/common/rating-badge";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { tagPath } from "@/lib/slug";
import type { TagGroupInfo } from "@/lib/tag-groups";
import { DeleteTagButton } from "./delete-tag-button";
import { EditTagDialog } from "./edit-tag-dialog";
import type { RatedTag } from "./tag-sort";

type TagRowProps = {
    /** With the counts of this kind only. */
    tag: RatedTag;
    group: TagGroupInfo;
};

// Only unused tags can be deleted (ADR 0015): deleting a used one would
// silently change videos and highlights.
export function TagRow({ tag, group }: TagRowProps) {
    const counts = { videos: tag.videoCount, highlights: tag.highlightCount };

    return (
        <TableRow>
            <TableCell className="pr-0 whitespace-normal sm:pr-2">
                {/* Opens the page with everything that uses it. A long name wraps inside the badge. */}
                <Badge
                    variant="secondary"
                    className="h-auto max-w-full shrink py-px whitespace-normal"
                    render={<Link to={tagPath(group.value, tag.name)} />}
                >
                    <span className="min-w-0 break-words">{tag.name}</span>
                </Badge>
            </TableCell>
            <TableCell className="px-0 text-center sm:px-2"><RatingBadge kind="videos" rating={tag.rating} /></TableCell>
            {group.countColumns.map((column) => (
                <TableCell key={column} className="px-0 text-center tabular-nums sm:px-2">{counts[column]}</TableCell>
            ))}
            <TableCell className="pr-1 pl-0 sm:px-2">
                <div className="flex justify-end gap-1">
                    <EditTagDialog tag={tag} group={group} />
                    {tag.videoCount === 0 && tag.highlightCount === 0 && <DeleteTagButton tag={tag} group={group} />}
                </div>
            </TableCell>
        </TableRow>
    );
}
