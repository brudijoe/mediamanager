import { useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { useVideos } from "@/hooks/useVideos";
import { memberHighlightsPath, memberHighlightYearPath, yearFromSegment } from "@/lib/slug";
import { memberParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { HighlightsOfYear, HighlightsOverview } from "../highlights/highlight-list-pages";
import { memberHighlightsOf } from "../highlights/highlight-with-video";
import { useRouteMember } from "./use-route-member";

/** "/artists/:artist/members/:member/highlights": the member's highlights, like the artist's. */
export function MemberHighlightsPage() {
    const { artist, member } = useRouteMember();
    const { data: videos = [], isPending } = useVideos();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    return (
        <HighlightsOverview
            artistName={artist.name}
            items={memberHighlightsOf(videos, member.id)}
            isPending={isPending}
            header={<ArtistSectionHeader parents={memberParents(artist.name, member.name)} current="Highlights" title={`${member.name} highlights`} />}
            emptyTitle={`No highlights featuring ${member.name} yet`}
            listLabel={`All ${member.name} highlights`}
            yearPath={(year) => memberHighlightYearPath(artist.name, member.name, year)}
        />
    );
}

/** "/artists/:artist/members/:member/highlights/2026": the member's highlights of one year. */
export function MemberHighlightYearPage() {
    const { artist, member } = useRouteMember();
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const year = yearFromSegment(yearParam);
    const { data: videos = [], isPending } = useVideos();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    const parents = [
        ...memberParents(artist.name, member.name),
        { label: "Highlights", to: memberHighlightsPath(artist.name, member.name) },
    ];
    return (
        <HighlightsOfYear
            artistName={artist.name}
            items={memberHighlightsOf(videos, member.id)}
            isPending={isPending}
            year={year}
            header={<ArtistSectionHeader parents={parents} current={year} title={`${member.name} highlights from ${year}`} />}
            listLabel={`${member.name} highlights from ${year}`}
        />
    );
}
