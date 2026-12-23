/** "1 video", "2 videos", "0 videos". */
export function countLabel(count: number, singular: string, plural: string): string {
    if (count === 1) {
        return `1 ${singular}`;
    }
    return `${count} ${plural}`;
}
