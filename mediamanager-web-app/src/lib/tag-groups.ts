import type { components } from "@/api/generated/openapi";
import { getHighlightKeywords } from "@/lib/video-keywords";
import type { VideoDto, VideoHighlightDto } from "@/types/types";

// "Tags" is what the app calls all of them together. The API and the database call each one a
// keyword and keep in its `groups` where it is offered (ADR 0036, 0038).
type Tag = Pick<components["schemas"]["Keyword"], "name" | "groups">;
export type TagGroup = components["schemas"]["KeywordGroup"];

export type TagGroupInfo = {
    value: TagGroup;
    /** URL part, e.g. "/tags/topics". */
    segment: string;
    label: string;
    singular: string;
    singularLabel: string;
    plural: string;
    /** What gets these tags, e.g. on the card of the Tags page. */
    usedFor: string;
    example: string;
    /** The counts that say something: a topic is never on a highlight. */
    countColumns: ("videos" | "highlights")[];
};

/** The kinds of tags, in the order of the Tags page. */
export const TAG_GROUPS: TagGroupInfo[] = [
    {
        value: "artists", segment: "keywords", label: "Keywords", singular: "keyword", singularLabel: "Keyword", plural: "keywords",
        usedFor: "Artists", example: "bickering", countColumns: ["videos", "highlights"],
    },
    {
        value: "topics", segment: "topics", label: "Topics", singular: "topic", singularLabel: "Topic", plural: "topics",
        usedFor: "Entertainment videos", example: "movies", countColumns: ["videos"],
    },
    {
        value: "entertainment-highlights", segment: "moments", label: "Moments", singular: "moment", singularLabel: "Moment", plural: "moments",
        usedFor: "Entertainment highlights", example: "plot twist", countColumns: ["highlights"],
    },
];

export function tagGroupInfo(group: TagGroup): TagGroupInfo {
    return TAG_GROUPS.find((info) => info.value === group)!;
}

/** Where a video belongs, which decides the tags for it and its highlights. */
export type Belonging = {
    hasArtist: boolean;
    inEntertainment: boolean;
};

export function belongingOf(video: Pick<VideoDto, "artistId" | "entertainmentChannelId">): Belonging {
    return { hasArtist: video.artistId !== null, inEntertainment: video.entertainmentChannelId !== null };
}

/** The groups to choose from for a video, or for one of its highlights. */
export function offeredGroups(item: "video" | "highlight", { hasArtist, inEntertainment }: Belonging): TagGroup[] {
    const groups: TagGroup[] = [];
    if (inEntertainment && item === "video") {
        groups.push("topics");
    }
    if (inEntertainment && item === "highlight") {
        groups.push("entertainment-highlights");
    }
    // The keywords are about people. A video that belongs to nothing yet gets them, too.
    if (hasArtist || !inEntertainment) {
        groups.push("artists");
    }
    return groups;
}

/** The names of a group's tags, in the order of the list. */
export function tagNamesIn(tags: Tag[], group: TagGroup): string[] {
    return tags.filter((tag) => tag.groups.includes(group)).map((tag) => tag.name);
}

/** One field of a form, e.g. "Topics": the names to choose from, and which are chosen. */
export type TagField = {
    group: TagGroup;
    names: string[];
    selected: string[];
    /** Shown as chosen, but changed somewhere else: the keywords of a video's highlights. */
    locked: string[];
};

type TagFieldsInput = {
    item: "video" | "highlight";
    belonging: Belonging;
    tags: Tag[];
    selected: string[];
    /** The tags of the video's highlights, which count for the video, too. */
    highlightTags?: string[];
};

/**
 * The tag fields of a video or highlight, for the app and the extension: "Topics" or "Moments"
 * for Entertainment, "Keywords" with an artist, and both for a show with idols. An item saves
 * all its tags in one list, so every chosen tag is in exactly one field.
 */
export function tagFields({ item, belonging, tags, selected, highlightTags = [] }: TagFieldsInput): TagField[] {
    const fields: TagField[] = [];
    const groups = offeredGroups(item, belonging);
    const entertainmentGroup = groups.find((group) => group !== "artists");

    let entertainmentNames: string[] = [];
    if (entertainmentGroup) {
        entertainmentNames = tagNamesIn(tags, entertainmentGroup);
        fields.push({
            group: entertainmentGroup,
            names: entertainmentNames,
            selected: selected.filter((name) => entertainmentNames.includes(name)),
            locked: [],
        });
    }

    const others = selected.filter((name) => !entertainmentNames.includes(name));
    if (groups.includes("artists")) {
        let locked = highlightTags;
        if (belonging.inEntertainment) {
            const moments = tagNamesIn(tags, "entertainment-highlights");
            locked = highlightTags.filter((name) => !moments.includes(name) && !entertainmentNames.includes(name));
        }
        const offered = tagNamesIn(tags, "artists").filter((name) => !entertainmentNames.includes(name));
        fields.push({ group: "artists", names: [...new Set([...offered, ...others, ...locked])], selected: others, locked });
    } else if (others.length > 0) {
        // Chosen before the video came to Entertainment: still shown, so it can be removed.
        fields.push({ group: "artists", names: others, selected: others, locked: [] });
    }
    return fields;
}

/** Names the fields together, e.g. on the extension's button that opens them; a show with idols has two. */
export function tagFieldsTitle(fields: TagField[]): string {
    if (fields.length === 1) {
        return tagGroupInfo(fields[0].group).label;
    }
    return "Tags";
}

export type NamedTags = { group: TagGroup; names: string[] };

/** In Entertainment the kinds are only known with the list of tags; an artist's videos have only keywords. */
function waitsForTags(video: VideoDto, tags: Tag[] | undefined) {
    return tags === undefined && belongingOf(video).inEntertainment;
}

/** The tags a video's page shows: its own by group, and those of its highlights. `allTags` is undefined while loading. */
export function videoTags(video: VideoDto, allTags: Tag[] | undefined): NamedTags[] {
    if (waitsForTags(video, allTags)) {
        return [];
    }
    const tags = allTags ?? [];
    const belonging = belongingOf(video);
    const fields = [
        ...tagFields({ item: "video", belonging, tags, selected: video.keywords }),
        ...tagFields({ item: "highlight", belonging, tags, selected: getHighlightKeywords(video) }),
    ];

    const offered = offeredGroups("video", belonging);
    const order: TagGroup[] = ["topics", "entertainment-highlights", "artists"];
    return order
        .map((group) => {
            const names = fields.filter((field) => field.group === group).flatMap((field) => field.selected);
            return { group, names: [...new Set(names)] };
        })
        // The video's own kinds always have a row ("—" without any), others only with a tag.
        .filter(({ group, names }) => offered.includes(group) || names.length > 0);
}

/** The tags a highlight's card shows; no row without any, the column is narrow. */
export function highlightTags(video: VideoDto, highlight: VideoHighlightDto, allTags: Tag[] | undefined): NamedTags[] {
    if (waitsForTags(video, allTags)) {
        return [];
    }
    return tagFields({ item: "highlight", belonging: belongingOf(video), tags: allTags ?? [], selected: highlight.keywords })
        .map(({ group, selected }) => ({ group, names: selected }))
        .filter(({ names }) => names.length > 0);
}
