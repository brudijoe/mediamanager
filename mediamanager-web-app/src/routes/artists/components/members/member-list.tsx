import { Link } from "react-router";
import { Users } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/common/empty-state";
import { useVideos } from "@/hooks/useVideos";
import { memberPath } from "@/lib/slug";
import { countMemberVideosAndHighlights } from "./member-counts";
import { OtherGroups } from "./other-groups";

type MemberListProps = {
    artist: ArtistWithMembersDto;
    /** true = only former members, false = only active members. */
    showFormer: boolean;
};

function pluralize(count: number, singular: string, plural: string) {
    if (count === 1) {
        return `${count} ${singular}`;
    }
    return `${count} ${plural}`;
}

/** Members tab of the artist page: one card per member with name and counts in one row. */
export function MemberList({ artist, showFormer }: MemberListProps) {
    const { data: videos = [] } = useVideos();

    const members = artist.members.filter((member) => {
        const isFormer = member.status === "former";
        return isFormer === showFormer;
    });

    if (members.length === 0) {
        let title = "No members found";
        if (showFormer) {
            title = "No former members";
        }
        return <EmptyState icon={Users} title={title} />;
    }

    return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((member) => {
                const { videoCount, highlightCount } = countMemberVideosAndHighlights(videos, member.id);

                return (
                    <Card key={member.id} className="p-0">
                        <Link
                            to={memberPath(artist.name, member.name)}
                            className="block h-auto w-full rounded-xl p-4 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                            aria-label={`Open ${member.name}`}
                        >
                            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                                <span className="truncate font-semibold">{member.name}</span>
                                <span className="text-sm text-muted-foreground">
                                    {pluralize(videoCount, "total video", "total videos")} ·{" "}
                                    {pluralize(highlightCount, "total highlight", "total highlights")}
                                </span>
                            </span>
                            <div className="mt-2 empty:hidden">
                                <OtherGroups otherGroups={member.otherGroups} />
                            </div>
                        </Link>
                    </Card>
                );
            })}
        </div>
    );
}
