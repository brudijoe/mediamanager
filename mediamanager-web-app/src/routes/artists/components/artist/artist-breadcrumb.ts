import type { BreadcrumbParent } from "@/components/layout/detail-breadcrumb";
import { getPublishedYear } from "@/lib/published-year";
import { artistPath, artistYearPath, memberPath, type ArtistSection } from "@/lib/slug";

/** Names of the artist's sections, as the cards and the breadcrumb show them. */
export const artistSectionLabels: Record<ArtistSection, string> = {
    details: "Details",
    videos: "Videos",
    highlights: "Highlights",
    music: "Music",
    channels: "Channels",
    members: "Members",
    related: "Related",
};

/** "Artists › <artist>": the start of the breadcrumb on every page below an artist. */
export function artistBreadcrumbParents(artistName: string): BreadcrumbParent[] {
    return [
        { label: "Artists", to: "/artists" },
        { label: artistName, to: artistPath(artistName) },
    ];
}

/** "Artists › <artist> › Music": the start of the breadcrumb on every page of a section. */
export function artistSectionParents(artistName: string, section: ArtistSection): BreadcrumbParent[] {
    return [
        ...artistBreadcrumbParents(artistName),
        { label: artistSectionLabels[section], to: artistPath(artistName, section) },
    ];
}

/** "Artists › <artist> › Members › <member>": the start of the breadcrumb on every page of a member. */
export function memberParents(artistName: string, memberName: string): BreadcrumbParent[] {
    return [
        ...artistSectionParents(artistName, "members"),
        { label: memberName, to: memberPath(artistName, memberName) },
    ];
}

/** "Artists › <artist> › Videos › 2026": above one video, so other videos of its year are one click away. */
export function videoYearParents(artistName: string, publishedAt: string | null): BreadcrumbParent[] {
    const year = getPublishedYear(publishedAt);
    return [
        ...artistSectionParents(artistName, "videos"),
        { label: year, to: artistYearPath(artistName, "videos", year) },
    ];
}

/** "Artists › <artist> › Music › 2023": above one album, so other releases of its year are one click away. */
export function albumYearParents(artistName: string, releaseYear: number): BreadcrumbParent[] {
    const year = String(releaseYear);
    return [
        ...artistSectionParents(artistName, "music"),
        { label: year, to: artistYearPath(artistName, "music", year) },
    ];
}
