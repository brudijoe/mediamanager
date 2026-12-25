import { Link } from "react-router";
import { cn } from "cn";
import { DetailRow } from "@/components/common/detail-card";
import { RatingBadge } from "@/components/common/rating-badge";
import { TagText } from "@/components/common/tag-text";
import { Badge } from "@/components/ui/badge";
import { artistSearchPath, tagPath } from "@/lib/slug";
import { tagGroupInfo, type NamedTags, type TagGroup } from "@/lib/tag-groups";

type TagBadgesProps = {
    /** With a count, the badge shows it: "funny 7". A rating (the average of the tag's videos) is the colored end of the badge. */
    tags: { name: string; count?: number; rating?: number | null }[];
    /** Where a badge leads. */
    pathOf: (name: string) => string;
};

/** Tags as badges, each a link; "—" without any. */
export function TagBadges({ tags, pathOf }: TagBadgesProps) {
    if (tags.length === 0) {
        return <span>—</span>;
    }

    return (
        <div className="flex flex-wrap gap-1">
            {tags.map((tag) => {
                const hasRating = typeof tag.rating === "number";
                return (
                    <Badge
                        key={tag.name}
                        variant="secondary"
                        // Without padding at the end, the rating fills it: one badge in two colors. Its icon would
                        // also make the padding at the start smaller than that of the other tags.
                        className={cn(hasRating && "gap-1.5 pr-0 has-data-[icon=inline-start]:pl-2")}
                        render={<Link to={pathOf(tag.name)} />}
                    >
                        <span><TagText tag={tag} /></span>
                        {hasRating && <RatingBadge kind="videos" rating={tag.rating ?? null} />}
                    </Badge>
                );
            })}
        </div>
    );
}

type TagRowsProps = {
    tags: NamedTags[];
    /** Null for a video without an artist. */
    artistName: string | null;
    /** What a keyword searches at the artist. */
    section: "videos" | "highlights";
};

/** One row per kind of tag. A keyword searches the artist's videos or highlights, any other tag opens its own page. */
export function TagRows({ tags, artistName, section }: TagRowsProps) {
    function pathOf(group: TagGroup, name: string) {
        if (group === "artists" && artistName) {
            return artistSearchPath(artistName, section, name);
        }
        return tagPath(group, name);
    }

    return tags.map(({ group, names }) => (
        <DetailRow key={group} label={tagGroupInfo(group).label}>
            <TagBadges tags={names.map((name) => ({ name }))} pathOf={(name) => pathOf(group, name)} />
        </DetailRow>
    ));
}
