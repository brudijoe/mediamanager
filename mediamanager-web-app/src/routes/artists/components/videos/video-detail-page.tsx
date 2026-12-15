import { useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert, CirclePlay, Pencil } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { CopyLinkButton } from "@/components/common/copy-link-button";
import { DetailCard, DetailRow } from "@/components/common/detail-card";
import { EmptyState } from "@/components/common/empty-state";
import { RatingBadge } from "@/components/common/rating-badge";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useArtists } from "@/hooks/useArtists";
import { useUpdateVideoDetails, useVideos } from "@/hooks/useVideos";
import { formatGermanDate } from "@/lib/format-date";
import { artistPath, videoPath } from "@/lib/slug";
import { getVideoKeywords } from "@/lib/video-keywords";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import type { VideoDetailsInput, VideoDto } from "@/types/types";
import { artistBreadcrumbParents } from "../artist/artist-breadcrumb";
import { DeleteVideoSection } from "./delete-video-section";
import { KeywordBadges } from "./keyword-badges";
import { MemberBadges } from "./member-badges";
import { VideoHighlights } from "./video-highlights";
import { VideoThumbnail } from "./video-thumbnail";

function VideoDetailSkeleton() {
    return (
        <div className="space-y-6" role="status" aria-label="Loading video">
            <Skeleton className="h-9 w-2/3" />
            <Skeleton className="h-48 w-full rounded-xl" />
        </div>
    );
}

/** Our description first; the YouTube title only when there is none. */
function videoName(video: VideoDto): string {
    return video.description?.trim() || video.title?.trim() || "Untitled video";
}

function publishedText(publishedAt: string | null): string {
    if (!publishedAt) {
        return "Unknown";
    }
    // The backend may send a full timestamp; only the day matters here.
    return formatGermanDate(publishedAt.slice(0, 10));
}

/**
 * One video of an artist: its facts, YouTube links and highlights, with "Edit video".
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

    return <VideoDetails artist={artist} video={video} />;
}

/** The page content, once the video is found. */
function VideoDetails({ artist, video }: { artist: ArtistWithMembersDto; video: VideoDto }) {
    const navigate = useNavigate();
    // Already cached by the artist layout; needed to follow a video that moved to another artist.
    const { data: artists = [] } = useArtists();
    const updateMutation = useUpdateVideoDetails();
    const [editOpen, setEditOpen] = useState(false);
    const name = videoName(video);

    // The year and the artist are part of the URL, so a change would otherwise lead to "Video not found".
    function followSavedVideo(details: VideoDetailsInput) {
        const savedArtist = artists.find((item) => item.id === details.artistId);
        if (!savedArtist) {
            navigate(artistPath(artist.name), { replace: true });
            return;
        }
        const publishedAt = details.publishedAt || video.publishedAt;
        navigate(videoPath(savedArtist.name, publishedAt, video.id), { replace: true });
    }

    function saveDetails(details: VideoDetailsInput, onSuccess: () => void) {
        updateMutation.mutate({ id: video.id, details }, {
            onSuccess: () => {
                onSuccess();
                followSavedVideo(details);
            },
        });
    }

    function openEditDialog() {
        updateMutation.reset();
        setEditOpen(true);
    }

    return (
        <div className="space-y-6">
            <DetailBreadcrumb
                // "Videos" leads back to the tab the video was opened from.
                parents={[...artistBreadcrumbParents(artist.name), { label: "Videos", to: artistPath(artist.name) }]}
                current={name}
                action={
                    <Button size="sm" onClick={openEditDialog}>
                        <Pencil aria-hidden="true" />
                        Edit video
                    </Button>
                }
            />

            <PageHeader title={name} />

            <DetailCard
                media={(
                    <VideoThumbnail
                        url={video.thumbnailUrl}
                        title={video.title || "video"}
                        highQuality
                        className="w-full sm:w-64"
                    />
                )}
            >
                <DetailRow label="Rating">
                    <RatingBadge rating={video.rating} />
                </DetailRow>
                <DetailRow label="Published">{publishedText(video.publishedAt)}</DetailRow>
                <DetailRow label="Channel">{video.channelName || "Channel unavailable"}</DetailRow>
                <DetailRow label="YouTube title">{video.title || "—"}</DetailRow>
                <DetailRow label="Members">
                    <MemberBadges video={video} artistMembers={artist.members} />
                </DetailRow>
                <DetailRow label="Keywords">
                    <KeywordBadges artistName={artist.name} keywords={getVideoKeywords(video)} />
                </DetailRow>
                <DetailRow label="YouTube">
                    <span className="flex flex-wrap items-center gap-2">
                        <DialogOpenYouTubeLink url={video.url}>
                            {(openDialog) => (
                                <Button type="button" variant="outline" size="sm" onClick={() => openDialog()}>
                                    <CirclePlay aria-hidden="true" />
                                    Open on YouTube
                                </Button>
                            )}
                        </DialogOpenYouTubeLink>
                        <CopyLinkButton url={video.url} title={video.title} />
                    </span>
                </DetailRow>
            </DetailCard>

            <VideoHighlights video={video} />

            {/* Only mounted while open, so every opening starts from the saved values (like in the old table). */}
            {editOpen && (
            <DialogVideoDetails
                video={video}
                open
                onOpenChange={setEditOpen}
                showStatus={false}
                isPending={updateMutation.isPending}
                error={updateMutation.error?.message}
                onSave={saveDetails}
                deleteSection={(
                    <DeleteVideoSection
                        video={video}
                        onDeleted={() => navigate(artistPath(artist.name), { replace: true })}
                    />
                )}
            />
            )}
        </div>
    );
}
