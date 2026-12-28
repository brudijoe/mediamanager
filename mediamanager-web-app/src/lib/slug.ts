import { tagGroupInfo, type TagGroup } from "@/lib/tag-groups";
import { getPublishedYear, UNKNOWN_YEAR } from "@/lib/published-year";

// The slugs made so far. Pages compare the same names again and again: the links of 100 channels,
// each checked for a name shared with another one, took 50 ms per key typed into the search.
const knownSlugs = new Map<string, string>();

/**
 * Turn a name into a readable URL segment.
 * Example: "tripleS" -> "triples", "Chae Won" -> "chae-won", "Beyoncé" -> "beyonce"
 *
 * Letters of every script are kept, so non-Latin names (e.g. Korean)
 * still get a usable slug instead of an empty string.
 */
export function slugify(text: string): string {
    const knownSlug = knownSlugs.get(text);
    if (knownSlug !== undefined) {
        return knownSlug;
    }
    const slug = text
        .normalize("NFKD") // split "é" into "e" + accent mark
        .replace(/\p{M}/gu, "") // drop the accent marks
        .normalize("NFC") // join Hangul and other split characters again
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-") // everything else becomes a dash
        .replace(/^-+|-+$/g, "");
    knownSlugs.set(text, slug);
    return slug;
}

/** Sections of the artist page. Each has its own page, e.g. "/artists/triples/music". */
export const artistSections = ["details", "videos", "highlights", "music", "channels", "members", "related"] as const;
export type ArtistSection = (typeof artistSections)[number];

/**
 * URL of an artist's page, e.g. "/artists/triples".
 * With a section, its page, e.g. "/artists/triples/music".
 */
export function artistPath(artistName: string, section?: ArtistSection): string {
    const path = `/artists/${encodeURIComponent(slugify(artistName))}`;
    if (section) {
        return `${path}/${section}`;
    }
    return path;
}

// Videos without a publication date are listed under "Unknown year"; their URLs say "unknown".
const UNKNOWN_YEAR_SEGMENT = "unknown";

/** URL part of a year: "2026", or "unknown" for videos without a publication date. */
export function yearSegment(year: string): string {
    if (year === UNKNOWN_YEAR) {
        return UNKNOWN_YEAR_SEGMENT;
    }
    return year;
}

/** The year label from a URL part: the reverse of `yearSegment`. */
export function yearFromSegment(segment: string): string {
    if (segment === UNKNOWN_YEAR_SEGMENT) {
        return UNKNOWN_YEAR;
    }
    return segment;
}

/** URL of the videos, highlights or releases of one year, e.g. "/artists/triples/videos/2026". */
export function artistYearPath(artistName: string, section: "videos" | "highlights" | "music", year: string): string {
    return `${artistPath(artistName, section)}/${yearSegment(year)}`;
}

/** URL of a member's detail page, e.g. "/artists/triples/members/chae-won". */
export function memberPath(artistName: string, memberName: string): string {
    return `${artistPath(artistName)}/members/${encodeURIComponent(slugify(memberName))}`;
}

/** URL of a member's facts, e.g. "/artists/triples/members/chae-won/details". */
export function memberDetailsPath(artistName: string, memberName: string): string {
    return `${memberPath(artistName, memberName)}/details`;
}

/** URL of a member's videos, e.g. "/artists/triples/members/chae-won/videos". */
export function memberVideosPath(artistName: string, memberName: string): string {
    return `${memberPath(artistName, memberName)}/videos`;
}

/** A member's videos searched for a word, e.g. "/artists/triples/members/chae-won/videos?q=funny". */
export function memberSearchPath(artistName: string, memberName: string, query: string): string {
    return `${memberVideosPath(artistName, memberName)}?${new URLSearchParams({ q: query })}`;
}

/** URL of a member's videos of one year, e.g. "/artists/triples/members/chae-won/videos/2026". */
export function memberVideoYearPath(artistName: string, memberName: string, year: string): string {
    return `${memberVideosPath(artistName, memberName)}/${yearSegment(year)}`;
}

/** URL of a member's highlights, e.g. "/artists/triples/members/chae-won/highlights". */
export function memberHighlightsPath(artistName: string, memberName: string): string {
    return `${memberPath(artistName, memberName)}/highlights`;
}

/** URL of a member's highlights of one year, e.g. "/artists/triples/members/chae-won/highlights/2026". */
export function memberHighlightYearPath(artistName: string, memberName: string, year: string): string {
    return `${memberHighlightsPath(artistName, memberName)}/${yearSegment(year)}`;
}

/** URL of the channels a member runs, e.g. "/artists/triples/members/chaeyeon/channels". */
export function memberChannelsPath(artistName: string, memberName: string): string {
    return `${memberPath(artistName, memberName)}/channels`;
}

/** URL of an album page, e.g. "/artists/triples/music/2026/12". */
export function albumPath(artistName: string, releaseYear: number, albumId: number): string {
    return `${artistYearPath(artistName, "music", String(releaseYear))}/${albumId}`;
}

/**
 * URL of a video page, e.g. "/artists/triples/videos/2026/21".
 * The year is only for readability (like on album pages); the id identifies the video.
 */
export function videoPath(artistName: string, publishedAt: string | null, videoId: number): string {
    return `${artistYearPath(artistName, "videos", getPublishedYear(publishedAt))}/${videoId}`;
}

/** URL of the tags of one kind, e.g. "/tags/topics". */
export function tagGroupPath(group: TagGroup): string {
    return `/tags/${tagGroupInfo(group).segment}`;
}

/** URL of the page with everything that uses a tag, e.g. "/tags/keywords/dance%20break". */
export function tagPath(group: TagGroup, name: string): string {
    return `${tagGroupPath(group)}/${encodeURIComponent(name)}`;
}

/** The videos or highlights of an artist searched for a word, e.g. "/artists/triples/videos?q=funny". */
export function artistSearchPath(artistName: string, section: "videos" | "highlights", query: string): string {
    return `${artistPath(artistName, section)}?${new URLSearchParams({ q: query })}`;
}
