import { Badge } from "@/components/ui/badge";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";
import type { VideoHighlightDto } from "@/types/types";
import { HighlightMembers } from "./highlight-members";

type HighlightDetailsProps = {
    highlight: VideoHighlightDto;
    /** Artist of the video the highlight belongs to. */
    videoArtistName: string | null;
};

export function HighlightDetails({ highlight, videoArtistName }: HighlightDetailsProps) {
    return (
        <dl className="grid min-w-0 flex-1 gap-3 sm:grid-cols-5">
            <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-muted-foreground">Description</dt>
                <dd className="break-words">{highlight.description}</dd>
            </div>
            <div>
                <dt className="text-xs font-medium text-muted-foreground">Members</dt>
                <dd className="mt-1">
                    <HighlightMembers members={highlight.members} videoArtistName={videoArtistName} />
                </dd>
            </div>
            <div>
                <dt className="text-xs font-medium text-muted-foreground">Keywords</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                    {highlight.keywords.length > 0
                        ? highlight.keywords.map((keyword) => (
                            <Badge key={keyword} variant="secondary">{keyword}</Badge>
                        ))
                        : "—"}
                </dd>
            </div>
            <div>
                <dt className="text-xs font-medium text-muted-foreground">Timestamp</dt>
                <dd className="tabular-nums">{formatYouTubeTimestamp(highlight.positionSeconds)}</dd>
            </div>
        </dl>
    );
}
