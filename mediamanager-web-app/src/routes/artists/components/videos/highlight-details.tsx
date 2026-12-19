import { Badge } from "@/components/ui/badge";
import type { VideoHighlightDto } from "@/types/types";
import { highlightTitle } from "./highlight-label";
import { HighlightMembers } from "./highlight-members";

type HighlightDetailsProps = {
    highlight: VideoHighlightDto;
    /** Artist of the video the highlight belongs to. */
    videoArtistName: string | null;
};

export function HighlightDetails({ highlight, videoArtistName }: HighlightDetailsProps) {
    return (
        // The timestamp is not listed here, because the play button next to the details shows it.
        <dl className="grid min-w-0 flex-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-muted-foreground">Description</dt>
                <dd className="break-words">{highlightTitle(highlight)}</dd>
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
        </dl>
    );
}
