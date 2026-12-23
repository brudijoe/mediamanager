import { useState } from "react";
import { cn } from "cn";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { CircleAlert, Video } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { DetailMediaCard, DetailRow } from "@/components/common/detail-card";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { playerControlClassName } from "@/components/common/player-control";
import { EmptyState } from "@/components/common/empty-state";
import { RatingBadge } from "@/components/common/rating-badge";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { StatusBoard, StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { FieldError } from "@/components/ui/field";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useArtists } from "@/hooks/useArtists";
import { useUpdateVideoDetails, useVideos } from "@/hooks/useVideos";
import { formatGermanDate } from "@/lib/format-date";
import { artistPath, artistYearPath, videoPath } from "@/lib/slug";
import { getPublishedYear } from "@/lib/published-year";
import { detailsWith } from "@/lib/video-details";
import { getVideoKeywords } from "@/lib/video-keywords";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { VideoStatusSelect } from "@/pages/video-card";
import type { VideoDetailsInput, VideoDto } from "@/types/types";
import { videoYearParents } from "../artist/artist-breadcrumb";
import { ChannelBadge } from "./channel-badge";
import { DeleteArtistVideoButton } from "./delete-artist-video-button";
import { KeywordBadges } from "./keyword-badges";
import { MemberBadges } from "./member-badges";
import { VideoHighlights } from "./video-highlights";
import { videoName } from "./video-name";
import { VideoDetailThumbnail } from "./video-detail-thumbnail";

type VideoStatus = VideoDto["status"];

/** The video card while loading: thumbnail, beside it seven fact rows, like the real card. */
function VideoCardSkeleton() {
    return (
        <Card size="sm">
            <CardContent>
                {/* Wraps like DetailMediaCard: the rows sit beside the thumbnail when they fit. */}
                <div className="flex flex-wrap items-start gap-4">
                    <Skeleton className="aspect-video w-full rounded-md sm:w-80" />
                    <div className="min-w-44 flex-1 space-y-2">
                        {Array.from({ length: 7 }, (_, index) => (
                            <Skeleton key={index} className="h-5 w-3/4" />
                        ))}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

/** One highlight card while loading: its picture, with a row beside or below it like the real card. */
function HighlightCardSkeleton() {
    return (
        <Card size="sm">
            <CardContent className="flex flex-wrap items-start gap-3">
                <Skeleton className="aspect-video w-full rounded-md sm:w-80 lg:w-full" />
                <Skeleton className="h-5 min-w-44 flex-1" />
            </CardContent>
        </Card>
    );
}

function VideoDetailSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading video">
            <Skeleton className="h-8 w-1/2" />
            <StatusBoard
                current={<StatusSectionSkeleton><VideoCardSkeleton /></StatusSectionSkeleton>}
                queue={(
                    <StatusSectionSkeleton>
                        <HighlightCardSkeleton />
                        <HighlightCardSkeleton />
                    </StatusSectionSkeleton>
                )}
            />
        </div>
    );
}


function publishedText(publishedAt: string | null): string {
    if (!publishedAt) {
        return "Unknown";
    }
    // The backend may send a full timestamp; only the day matters here.
    return formatGermanDate(publishedAt.slice(0, 10));
}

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

    return <VideoDetails artist={artist} video={video} />;
}

/** The page content, once the video is found. */
function VideoDetails({ artist, video }: { artist: ArtistWithMembersDto; video: VideoDto }) {
    const navigate = useNavigate();
    // Already cached by the artist layout; needed for the channel's link and to follow a video that moved to another artist.
    const { data: artists = [] } = useArtists();
    const updateMutation = useUpdateVideoDetails();
    // Its own mutation, so a failed status change shows its error below the select, not in the dialog.
    const statusMutation = useUpdateVideoDetails();
    const [editOpen, setEditOpen] = useState(false);
    // Set when "Watched" was picked in the status select, so the dialog saves that status.
    const [editStatus, setEditStatus] = useState<VideoStatus | undefined>(undefined);
    const name = videoName(video);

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

    function saveDetails(details: VideoDetailsInput, onSuccess: () => void) {
        updateMutation.mutate({ id: video.id, details }, {
            onSuccess: () => {
                onSuccess();
                followSavedVideo(details);
            },
        });
    }

    function openEditDialog(status?: VideoStatus) {
        updateMutation.reset();
        setEditStatus(status);
        setEditOpen(true);
    }

    function changeStatus(status: VideoStatus) {
        // Watched videos need an artist and a description, so ask for them first (like on the cards).
        if (status === "watched") {
            openEditDialog("watched");
            return;
        }
        statusMutation.mutate({ id: video.id, details: detailsWith(video, { status }) });
    }

    return (
        <div className="space-y-3">
            <DetailBreadcrumb
                // The year leads to the other videos of that year.
                parents={videoYearParents(artist.name, video.publishedAt)}
                current={name}
            />

            {/* Like the Videos page: "Video" on the left, its highlights as the 320px column on the right
                from lg:. Both headings share the first row, so the thumbnail and the first highlight's
                picture start at the same height. */}
            <StatusBoard
                current={(
                    <StatusSection title="Video" icon={<Video aria-hidden="true" className="size-4 text-section-videos" />}>
                        <DetailMediaCard
                            title={name}
                            // The description row says it, so the rows start level with the thumbnail.
                            titleHidden
                            media={(
                                <VideoDetailThumbnail
                                    video={video}
                                    // Edit and delete sit on the thumbnail too, like delete on the Watching card.
                                    actions={(
                                        <>
                                            {/* Outlined like copy link next to it. */}
                                            <EditIconButton
                                                thing="video"
                                                variant="outline"
                                                className={cn("text-muted-foreground", playerControlClassName)}
                                                onClick={() => openEditDialog()}
                                            />
                                            <DeleteArtistVideoButton
                                                video={video}
                                                onThumbnail
                                                onDeleted={() => navigate(artistYearPath(artist.name, "videos", getPublishedYear(video.publishedAt)), { replace: true })}
                                            />
                                        </>
                                    )}
                                    statusSelect={(
                                        <VideoStatusSelect
                                            videoId={video.id}
                                            status={video.status}
                                            disabled={statusMutation.isPending}
                                            onChange={changeStatus}
                                            className={playerControlClassName}
                                        />
                                    )}
                                />
                            )}
                            // The select sits on the thumbnail (like on the Watching card), so only its error is shown here.
                            footer={<FieldError>{statusMutation.error?.message}</FieldError>}
                        >
                            <DetailRow label="Description">{video.description?.trim() || "—"}</DetailRow>
                            <DetailRow label="Rating">
                                <RatingBadge rating={video.rating} skipped={video.skipped} />
                            </DetailRow>
                            <DetailRow label="Channel">
                                <ChannelBadge channelName={video.channelName} artist={artist} artists={artists} />
                            </DetailRow>
                            <DetailRow label="Video title">{video.title || "—"}</DetailRow>
                            <DetailRow label="Published">{publishedText(video.publishedAt)}</DetailRow>
                            <DetailRow label="Members">
                                <MemberBadges members={video.members} artistName={video.artistName} artistMembers={artist.members} />
                            </DetailRow>
                            <DetailRow label="Keywords">
                                <KeywordBadges artistName={artist.name} keywords={getVideoKeywords(video)} />
                            </DetailRow>
                        </DetailMediaCard>
                    </StatusSection>
                )}
                queue={<VideoHighlights video={video} />}
            />

            {/* Only mounted while open, so every opening starts from the saved values (like in the old table). */}
            {editOpen && (
            <DialogVideoDetails
                video={video}
                open
                onOpenChange={setEditOpen}
                saveStatus={editStatus}
                isPending={updateMutation.isPending}
                error={updateMutation.error?.message}
                onSave={saveDetails}
            />
            )}
        </div>
    );
}
