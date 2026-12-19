import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";

type HighlightLabelParts = {
    description: string | null;
    members: { name: string }[];
    keywords: string[];
};

/**
 * Name of a highlight. The description is optional, so without one the members and
 * keywords name it ("Hayeon, ChaeWon · funny, bickering").
 */
export function highlightTitle({ description, members, keywords }: HighlightLabelParts): string {
    if (description?.trim()) {
        return description.trim();
    }

    const parts: string[] = [];
    if (members.length > 0) {
        parts.push(members.map((member) => member.name).join(", "));
    }
    if (keywords.length > 0) {
        parts.push(keywords.join(", "));
    }
    if (parts.length === 0) {
        return "Highlight";
    }
    return parts.join(" · ");
}

/** "09:25–09:50" for a scene, "09:25" for a highlight saved before scenes had an end. */
export function formatHighlightTime({ positionSeconds, endSeconds }: { positionSeconds: number; endSeconds: number | null }): string {
    const start = formatYouTubeTimestamp(positionSeconds);
    if (endSeconds === null) {
        return start;
    }
    return `${start}–${formatYouTubeTimestamp(endSeconds)}`;
}
