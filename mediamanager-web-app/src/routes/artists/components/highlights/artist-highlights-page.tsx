import { useOutletContext, useParams } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { useVideos } from "@/hooks/useVideos";
import { artistYearPath, yearFromSegment } from "@/lib/slug";
import { artistBreadcrumbParents, artistSectionParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { HighlightsOfYear, HighlightsOverview } from "./highlight-list-pages";
import { artistHighlightsOf } from "./highlight-with-video";

/** "/artists/:artist/highlights": every highlight of the artist's videos, then one link per year. */
export function ArtistHighlightsPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: videos = [], isPending } = useVideos();

    return (
        <HighlightsOverview
            artistName={artist.name}
            items={artistHighlightsOf(videos, artist.id)}
            isPending={isPending}
            header={<ArtistSectionHeader parents={artistBreadcrumbParents(artist.name)} current="Highlights" title={`${artist.name} highlights`} />}
            emptyTitle={`No highlights found for ${artist.name}`}
            listLabel={`All ${artist.name} highlights`}
            yearPath={(year) => artistYearPath(artist.name, "highlights", year)}
        />
    );
}

/** "/artists/:artist/highlights/2026": the highlights of the videos published in one year. */
export function ArtistHighlightYearPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const year = yearFromSegment(yearParam);
    const { data: videos = [], isPending } = useVideos();

    return (
        <HighlightsOfYear
            artistName={artist.name}
            items={artistHighlightsOf(videos, artist.id)}
            isPending={isPending}
            year={year}
            header={<ArtistSectionHeader parents={artistSectionParents(artist.name, "highlights")} current={year} title={`${artist.name} highlights from ${year}`} />}
            listLabel={`${artist.name} highlights from ${year}`}
        />
    );
}
