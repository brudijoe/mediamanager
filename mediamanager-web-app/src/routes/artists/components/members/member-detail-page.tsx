import { useParams, useOutletContext } from "react-router";
import { useVideos } from "@/hooks/useVideos";
import type { ArtistWithMembersDto } from "@/api/artists";
import { CircleAlert, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { HighlightsByYear, type HighlightWithVideo } from "../videos/highlights-by-year";
import { MemberHeader } from "./member-header";
import { countMemberVideosAndHighlights } from "./member-counts";
import { slugify } from "@/lib/slug";

/**
 * Member detail page - shows a single member and their highlights across all videos.
 * This is for /artists/:artistSlug/members/:memberSlug
 */
export function MemberDetailPage() {
    const { memberSlug } = useParams<{
        memberSlug: string;
    }>();
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: videos = [] } = useVideos();

    if (!memberSlug) {
        return <EmptyState icon={CircleAlert} title="Invalid parameters" />;
    }

    // Member names are unique per artist, so the slug identifies the member.
    const member = artist.members.find((m) => slugify(m.name) === slugify(memberSlug));

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    // Find all highlights featuring this member
    const memberHighlights: HighlightWithVideo[] = [];
    videos.forEach((video) => {
        const highlights = video.highlights || [];
        highlights.forEach((highlight) => {
            if (highlight.members.some((m) => m.id === member.id)) {
                memberHighlights.push({ highlight, video });
            }
        });
    });

    const { videoCount, highlightCount } = countMemberVideosAndHighlights(videos, member.id);

    return (
        <div className="space-y-6">
            <MemberHeader
                artist={artist}
                member={member}
                videoCount={videoCount}
                highlightCount={highlightCount}
            />

            {memberHighlights.length > 0 ? (
                <HighlightsByYear items={memberHighlights} />
            ) : (
                <EmptyState icon={Sparkles} title="No highlights featuring this member yet" />
            )}
        </div>
    );
}
