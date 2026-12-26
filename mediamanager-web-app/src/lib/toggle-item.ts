/** Adds the value when it is missing and removes it when it is there. */
export function toggleItem<T>(items: T[], item: T): T[] {
    if (items.includes(item)) {
        return items.filter((existing) => existing !== item);
    }
    return [...items, item];
}
