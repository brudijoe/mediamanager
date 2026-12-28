import { TitledRowList } from "@/components/common/row-list";
import { Skeleton } from "@/components/ui/skeleton";
import { useHiddenVideos } from "@/hooks/useSubscriptions";
import { countLabel } from "@/lib/count-label";
import { NewVideoRow } from "@/routes/overview/components/new-video-row";
import { useDecisions } from "@/routes/overview/use-decisions";
import { hiddenReasonText } from "../rules";

/** What the rules of a channel hide and why, so a video hidden by mistake can still be added. */
export function HiddenVideos({ youtubeChannelId }: { youtubeChannelId: string }) {
    const { data: hiddenVideos = [], dataUpdatedAt, isPending } = useHiddenVideos(youtubeChannelId);
    const { videos, openVideos, decisions, changeDecision } = useDecisions(hiddenVideos);

    if (isPending) {
        return (
            <div role="status" aria-label="Loading hidden videos" className="p-2">
                <Skeleton className="h-24" />
            </div>
        );
    }
    if (videos.length === 0) {
        return <p className="p-2 text-muted-foreground">No hidden videos</p>;
    }

    return (
        <TitledRowList title="Hidden videos" meta={countLabel(openVideos.length, "video", "videos")} label="Hidden videos">
            {videos.map((video) => (
                <NewVideoRow
                    key={video.youtubeVideoId}
                    video={video}
                    fetchedAt={dataUpdatedAt}
                    hiddenReason={hiddenReasonText(video)}
                    decision={decisions.get(video.youtubeVideoId) ?? null}
                    onDecisionChange={(decision) => changeDecision(video, decision)}
                />
            ))}
        </TitledRowList>
    );
}
