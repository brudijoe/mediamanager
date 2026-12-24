import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { useArtists } from "@/hooks/useArtists";
import { useVideos } from "@/hooks/useVideos";
import { getPublishedYear } from "@/lib/published-year";
import { artistPath, artistYearPath, videoPath } from "@/lib/slug";
import type { VideoDetailsInput, VideoDto } from "@/types/types";
import { videoYearParents } from "../artist/artist-breadcrumb";
import { VideoDetails, VideoDetailSkeleton } from "./video-details";

/**
 * One video of an artist: thumbnail to play it, its facts and highlights, with "Edit video".
 * URL: /artists/:artistSlug/videos/:year/:videoId
 */
export function VideoDetailPage() {
    const { videoId } = useParams<{ videoId: string }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: videos = [], isPending } = useVideos();

    if (isPending) {
        return <VideoDetailSkeleton />;
    }

    // The year in the URL is only for readability; the id identifies the video.
    const video = videos.find((item) => item.id === Number(videoId) && item.artistId === artist.id);
    if (!video) {
        return <EmptyState icon={CircleAlert} title="Video not found" />;
    }

    return <ArtistVideo artist={artist} video={video} />;
}

/** The page content, once the video is found. */
function ArtistVideo({ artist, video }: { artist: ArtistWithMembersDto; video: VideoDto }) {
    const navigate = useNavigate();
    // Already cached by the artist layout; needed to follow a video that moved to another artist.
    const { data: artists = [] } = useArtists();

    // The year and the artist are part of the URL, so a change would otherwise lead to "Video not found".
    function followSavedVideo(details: VideoDetailsInput) {
        const savedArtist = artists.find((item) => item.id === details.artistId);
        if (!savedArtist) {
            navigate(artistPath(artist.name, "videos"), { replace: true });
            return;
        }
        const publishedAt = details.publishedAt || video.publishedAt;
        navigate(videoPath(savedArtist.name, publishedAt, video.id), { replace: true });
    }

    return (
        <VideoDetails
            video={video}
            // The year leads to the other videos of that year.
            parents={videoYearParents(artist.name, video.publishedAt)}
            onSaved={followSavedVideo}
            onDeleted={() => navigate(artistYearPath(artist.name, "videos", getPublishedYear(video.publishedAt)), { replace: true })}
        />
    );
}
