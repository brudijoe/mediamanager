import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";

type HighlightLabelParts = {
    description: string | null;
    members: { name: string }[];
    keywords: string[];
};

/** Members and keywords as a highlight's name ("Hayeon, ChaeWon · funny, bickering"), "" without both. */
export function membersAndKeywordsTitle(members: { name: string }[], keywords: string[]): string {
    const parts: string[] = [];
    if (members.length > 0) {
        parts.push(members.map((member) => member.name).join(", "));
    }
    if (keywords.length > 0) {
        parts.push(keywords.join(", "));
    }
    return parts.join(" · ");
}

/**
 * Name of a highlight. The description is optional, so without one the members and
 * keywords name it ("Hayeon, ChaeWon · funny, bickering").
 */
export function highlightTitle({ description, members, keywords }: HighlightLabelParts): string {
    if (description?.trim()) {
        return description.trim();
    }
    const title = membersAndKeywordsTitle(members, keywords);
    if (!title) {
        return "Highlight";
    }
    return title;
}

/**
 * The title of a video's only highlight, offered as the video's description
 * (ADR 0025). "" with several highlights, which would need a choice, or when
 * the highlight has no name of its own.
 */
export function onlyHighlightTitle(highlights: HighlightLabelParts[]): string {
    if (highlights.length !== 1) {
        return "";
    }
    const [highlight] = highlights;
    return highlight.description?.trim() || membersAndKeywordsTitle(highlight.members, highlight.keywords);
}

/**
 * The description after the chosen members or keywords changed. While it is
 * empty or still their old name, it follows them, so their name is saved as
 * real text the user can edit; text the user typed stays.
 */
export function followMembersAndKeywords(description: string, previousTitle: string, nextTitle: string): string {
    if (!description.trim() || description === previousTitle) {
        return nextTitle;
    }
    return description;
}

/** "09:25–09:50" for a scene, "09:25" for a highlight saved before scenes had an end. */
export function formatHighlightTime({ positionSeconds, endSeconds }: { positionSeconds: number; endSeconds: number | null }): string {
    const start = formatYouTubeTimestamp(positionSeconds);
    if (endSeconds === null) {
        return start;
    }
    return `${start}–${formatYouTubeTimestamp(endSeconds)}`;
}
