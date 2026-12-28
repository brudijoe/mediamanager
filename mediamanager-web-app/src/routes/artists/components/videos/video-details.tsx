import { useState } from "react";
import { cn } from "cn";
import { Link } from "react-router";
import { Video } from "lucide-react";
import { DetailMediaCard, DetailRow } from "@/components/common/detail-card";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { playerControlClassName } from "@/components/common/player-control";
import { RatingBadge } from "@/components/common/rating-badge";
import { DetailBreadcrumb, type BreadcrumbParent } from "@/components/layout/detail-breadcrumb";
import { StatusBoard, StatusSection, StatusSectionSkeleton } from "@/components/layout/status-board";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useArtists } from "@/hooks/useArtists";
import { useKeywords } from "@/hooks/useKeywords";
import { useUpdateVideoDetails } from "@/hooks/useVideos";
import { formatGermanDate } from "@/lib/format-date";
import { artistPath } from "@/lib/slug";
import { videoTags } from "@/lib/tag-groups";
import { detailsWith } from "@/lib/video-details";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import { DialogVideoDetails } from "@/pages/dialog-video-details";
import { VideoStatusSelect, type VideoStatusChange } from "@/pages/video-card";
import type { VideoDetailsInput, VideoDto } from "@/types/types";
import { ChannelBadge } from "./channel-badge";
import { DeleteArtistVideoButton } from "./delete-artist-video-button";
import { MemberBadges } from "./member-badges";
import { RelatedVideos } from "./related-videos-section";
import { TagRows } from "./tag-badges";
import { VideoHighlights } from "./video-highlights";
import { videoName } from "./video-name";
import { VideoDetailThumbnail } from "./video-detail-thumbnail";
import { RewatchButton } from "./rewatch-button";
import { WatchedInfo } from "./watched-info";

type VideoStatus = VideoDto["status"];

/** The video card while loading: thumbnail, beside it the fact rows, on a wide screen six and the rest in a second column like the real card. */
function VideoCardSkeleton() {
    return (
        <Card size="sm">
            <CardContent>
                {/* Wraps like DetailMediaCard: the rows sit beside the thumbnail when they fit. */}
                <div className="flex flex-wrap items-start gap-4">
                    <Skeleton className="aspect-video w-full rounded-md sm:w-80" />
                    <div className="grid min-w-44 flex-1 gap-x-4 gap-y-2 2xl:grid-flow-col 2xl:grid-cols-2 2xl:grid-rows-6">
                        {Array.from({ length: 8 }, (_, index) => (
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

export function VideoDetailSkeleton() {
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

type VideoDetailsProps = {
    video: VideoDto;
    /** The breadcrumb above the video: the page it was opened from. */
    parents: BreadcrumbParent[];
    /** Names the video's artist in a row, for a page that is not the artist's own. */
    showArtist?: boolean;
    /** After the details were saved, e.g. to follow a video that moved to another artist. */
    onSaved?: (details: VideoDetailsInput) => void;
    /** After the video was deleted, so the page can leave. */
    onDeleted: () => void;
};

/** The content of a video's page, below an artist or below a channel of Entertainment. */
export function VideoDetails({ video, parents, showArtist = false, onSaved, onDeleted }: VideoDetailsProps) {
    const { data: artists = [] } = useArtists();
    const { data: tags } = useKeywords();
    const artist = artists.find((item) => item.id === video.artistId);
    const updateMutation = useUpdateVideoDetails();
    // Its own mutation, so a failed status change shows its error below the select, not in the dialog.
    const statusMutation = useUpdateVideoDetails();
    const [editOpen, setEditOpen] = useState(false);
    // Set when "Watched" was picked in the status select, so the dialog saves that status.
    const [editStatus, setEditStatus] = useState<VideoStatus | undefined>(undefined);
    const name = videoName(video);
    const description = video.description?.trim();
    // A video of Entertainment often has neither, so there an empty row says nothing; an artist's video should have both.
    const hidesEmptyRows = video.entertainmentChannelId !== null;

    function saveDetails(details: VideoDetailsInput, onSuccess: () => void) {
        updateMutation.mutate({ id: video.id, details }, {
            onSuccess: () => {
                onSuccess();
                onSaved?.(details);
            },
        });
    }

    function openEditDialog(status?: VideoStatus) {
        updateMutation.reset();
        setEditStatus(status);
        setEditOpen(true);
    }

    function changeStatus(change: VideoStatusChange) {
        // Watched videos need an artist, so ask for them first (like on the cards).
        if (change.status === "watched") {
            openEditDialog("watched");
            return;
        }
        statusMutation.mutate({ id: video.id, details: detailsWith(video, change) });
    }

    return (
        <div className="space-y-3">
            <DetailBreadcrumb
                parents={parents}
                current={name}
            />

            {/* Like the Videos page: "Video" on the left, its highlights as the 320px column on the right
                from lg:. Both headings share the first row, so the thumbnail and the first highlight's
                picture start at the same height. */}
            <StatusBoard
                current={(
                    <div className="min-w-0 space-y-6">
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
                                                {video.isSeen && <RewatchButton video={video} />}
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
                                                    onDeleted={onDeleted}
                                                />
                                            </>
                                        )}
                                        statusSelect={(
                                            <VideoStatusSelect
                                                video={video}
                                                disabled={statusMutation.isPending}
                                                onChange={changeStatus}
                                                className={playerControlClassName}
                                            />
                                        )}
                                    />
                                )}
                                flowRows
                                // The select sits on the thumbnail (like on the Watching card), so only its error is shown here.
                                footer={<FieldError>{statusMutation.error?.message}</FieldError>}
                            >
                                {(description || !hidesEmptyRows) && (
                                    <DetailRow label="Description">{description || "—"}</DetailRow>
                                )}
                                <DetailRow label="Rating">
                                    <RatingBadge kind="videos" rating={video.rating} skipped={video.skipped} />
                                </DetailRow>
                                <DetailRow label="Channel">
                                    <ChannelBadge video={video} artists={artists} />
                                </DetailRow>
                                <DetailRow label="Video title">{video.title || "—"}</DetailRow>
                                <DetailRow label="Published">{publishedText(video.publishedAt)}</DetailRow>
                                {video.durationSeconds !== null && (
                                    <DetailRow label="Duration">{formatYouTubeTimestamp(video.durationSeconds)}</DetailRow>
                                )}
                                {video.lastWatchedAt !== null && (
                                    <DetailRow label={video.rewatches.length > 0 ? "Rewatched" : "Watched"}>
                                        <WatchedInfo video={video} />
                                    </DetailRow>
                                )}
                                {showArtist && video.artistName && (
                                    <DetailRow label="Artist">
                                        <Badge variant="outline" render={<Link to={artistPath(video.artistName)} />}>{video.artistName}</Badge>
                                    </DetailRow>
                                )}
                                {(video.members.length > 0 || !hidesEmptyRows) && (
                                    <DetailRow label="Members">
                                        <MemberBadges members={video.members} artistName={video.artistName} artistMembers={artist?.members ?? []} />
                                    </DetailRow>
                                )}
                                <TagRows tags={videoTags(video, tags)} artistName={video.artistName} section="videos" />
                            </DetailMediaCard>
                        </StatusSection>
                        <RelatedVideos video={video} />
                    </div>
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
