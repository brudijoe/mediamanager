type TagTextProps = {
    tag: { name: string; count?: number };
};

/**
 * The text of a tag's badge: "funny", or "funny 7" with the number of videos.
 * Not "7x": that already means a rewatch (`RewatchBadge`).
 */
export function TagText({ tag }: TagTextProps) {
    if (tag.count === undefined) {
        return tag.name;
    }
    return <>{tag.name} <span className="tabular-nums text-muted-foreground">{tag.count}</span></>;
}
