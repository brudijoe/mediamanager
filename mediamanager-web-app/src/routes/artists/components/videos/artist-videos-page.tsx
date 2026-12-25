import { useOutletContext, useParams } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { useVideos } from "@/hooks/useVideos";
import { countLabel } from "@/lib/count-label";
import { artistYearPath, yearFromSegment } from "@/lib/slug";
import type { VideoDto } from "@/types/types";
import { artistBreadcrumbParents, artistSectionParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { VideosOfYear, VideosOverview } from "./video-list-pages";

/** "43 videos · 27 highlights", the same counts as the Videos card on the artist page. */
function videoMeta(videos: VideoDto[]): string {
    const highlightCount = videos.reduce((sum, video) => sum + (video.highlights?.length ?? 0), 0);
    return `${countLabel(videos.length, "video", "videos")} · ${countLabel(highlightCount, "highlight", "highlights")}`;
}

function watchedVideosOf(videos: VideoDto[], artistId: number): VideoDto[] {
    return videos.filter((video) => video.artistId === artistId && video.status === "watched");
}

/**
 * "/artists/:artist/videos": all watched videos in one box, then one link per year.
 * A year opens its own page, which the breadcrumb of a video leads back to.
 */
export function ArtistVideosPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: videos = [], isPending } = useVideos();

    return (
        <VideosOverview
            artistName={artist.name}
            videos={watchedVideosOf(videos, artist.id)}
            isPending={isPending}
            header={<ArtistSectionHeader parents={artistBreadcrumbParents(artist.name)} current="Videos" title={`${artist.name} videos`} />}
            emptyTitle={`No watched videos found for ${artist.name}`}
            listLabel={`All ${artist.name} videos`}
            metaOf={videoMeta}
            yearPath={(year) => artistYearPath(artist.name, "videos", year)}
        />
    );
}

/** "/artists/:artist/videos/2026": the watched videos of one year. */
export function ArtistVideoYearPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { year: yearParam = "" } = useParams<{ year: string }>();
    const year = yearFromSegment(yearParam);
    const { data: videos = [], isPending } = useVideos();

    return (
        <VideosOfYear
            artistName={artist.name}
            videos={watchedVideosOf(videos, artist.id)}
            isPending={isPending}
            year={year}
            header={<ArtistSectionHeader parents={artistSectionParents(artist.name, "videos")} current={year} title={`${artist.name} videos from ${year}`} />}
            emptyTitle={`No watched videos from ${year}`}
            listLabel={`${artist.name} videos from ${year}`}
        />
    );
}
