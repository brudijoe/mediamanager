import { Link } from "react-router";
import { DetailRow } from "@/components/common/detail-card";
import { Badge } from "@/components/ui/badge";
import { artistSearchPath, tagPath } from "@/lib/slug";
import { tagGroupInfo, type NamedTags, type TagGroup } from "@/lib/tag-groups";

type TagBadgesProps = {
    names: string[];
    /** Where a badge leads. */
    pathOf: (name: string) => string;
};

/** Tags as badges, each a link; "—" without any. */
export function TagBadges({ names, pathOf }: TagBadgesProps) {
    if (names.length === 0) {
        return <span>—</span>;
    }

    return (
        <div className="flex flex-wrap gap-1">
            {names.map((name) => (
                <Badge key={name} variant="secondary" render={<Link to={pathOf(name)} />}>
                    {name}
                </Badge>
            ))}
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
            <TagBadges names={names} pathOf={(name) => pathOf(group, name)} />
        </DetailRow>
    ));
}
