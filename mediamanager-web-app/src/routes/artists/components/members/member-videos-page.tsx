import { useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { useVideos } from "@/hooks/useVideos";
import { countLabel } from "@/lib/count-label";
import { memberVideosPath, memberVideoYearPath, yearFromSegment } from "@/lib/slug";
import type { VideoDto } from "@/types/types";
import { memberParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { VideosOfYear, VideosOverview } from "../videos/video-list-pages";
import { memberHighlightsOf } from "../highlights/highlight-with-video";
import { memberVideosOf } from "./member-counts";
import { useRouteMember } from "./use-route-member";

/** "13 videos · 3 highlights" of the videos the search and filters leave: only the member's own highlights, like on the members page. */
function memberVideoMeta(videos: VideoDto[], memberId: number): string {
    const highlightCount = memberHighlightsOf(videos, memberId).length;
    return `${countLabel(videos.length, "video", "videos")} · ${countLabel(highlightCount, "highlight", "highlights")}`;
}

/** "/artists/:artist/members/:member/videos": the videos the member is in, like the artist's. */
export function MemberVideosPage() {
    const { artist, member } = useRouteMember();
    const { data: videos = [], isPending } = useVideos();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    return (
        <VideosOverview
            artistName={artist.name}
            videos={memberVideosOf(videos, member.id)}
            isPending={isPending}
            header={<ArtistSectionHeader parents={memberParents(artist.name, member.name)} current="Videos" title={`${member.name} videos`} />}
            emptyTitle={`No videos featuring ${member.name} yet`}
            listLabel={`All ${member.name} videos`}
            metaOf={(shownVideos) => memberVideoMeta(shownVideos, member.id)}
            yearPath={(year) => memberVideoYearPath(artist.name, member.name, year)}
        />
    );
}

/** "/artists/:artist/members/:member/videos/2026": the member's videos of one year. */
export function MemberVideoYearPage() {
    const { artist, member } = useRouteMember();
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const year = yearFromSegment(yearParam);
    const { data: videos = [], isPending } = useVideos();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    const parents = [
        ...memberParents(artist.name, member.name),
        { label: "Videos", to: memberVideosPath(artist.name, member.name) },
    ];
    return (
        <VideosOfYear
            artistName={artist.name}
            videos={memberVideosOf(videos, member.id)}
            isPending={isPending}
            year={year}
            header={<ArtistSectionHeader parents={parents} current={year} title={`${member.name} videos from ${year}`} />}
            emptyTitle={`No videos from ${year}`}
            listLabel={`${member.name} videos from ${year}`}
        />
    );
}
