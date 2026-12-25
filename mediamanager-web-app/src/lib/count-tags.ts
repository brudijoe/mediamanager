export type CountedTag = {
    name: string;
    count: number;
};

/** How many items have each tag, most frequent first, ties by name. An item counts once per tag. */
export function countTags(tagsPerItem: string[][]): CountedTag[] {
    const counts = new Map<string, number>();
    for (const tags of tagsPerItem) {
        for (const name of new Set(tags)) {
            counts.set(name, (counts.get(name) ?? 0) + 1);
        }
    }
    return [...counts]
        .map(([name, count]) => ({ name, count }))
        .sort((first, second) => second.count - first.count || first.name.localeCompare(second.name));
}
