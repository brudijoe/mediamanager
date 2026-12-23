import { Link } from "react-router";
import { User, Users } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { useVideos } from "@/hooks/useVideos";
import { memberPath } from "@/lib/slug";
import { channelCountLabel, memberChannelsOf } from "./member-channels";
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

/** The artist's members: one card per member with picture, name and counts. */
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
        return <EmptyState icon={Users} color="members" title={title} />;
    }

    return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((member) => {
                const { videoCount, highlightCount } = countMemberVideosAndHighlights(videos, member.id);
                const counts = [
                    pluralize(videoCount, "video", "videos"),
                    pluralize(highlightCount, "highlight", "highlights"),
                ];
                // Most members run no channel, so "0 channels" would only be noise.
                const channelCount = memberChannelsOf(artist, member.id).length;
                if (channelCount > 0) {
                    counts.push(channelCountLabel(channelCount));
                }

                return (
                    <Card key={member.id} className="p-0">
                        <Link
                            to={memberPath(artist.name, member.name)}
                            className="flex h-full w-full items-center gap-3 rounded-xl p-4 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                            aria-label={`Open ${member.name}`}
                        >
                            <ProfilePicture imageFile={member.imageFile} name={member.name} placeholderIcon={User} focus={{ x: member.imageFocusX, y: member.imageFocusY }} className="size-12" />
                            {/* div, not span: the other groups are a list. */}
                            <div className="min-w-0 flex-1">
                                <span className="block break-words font-semibold leading-snug">{member.name}</span>
                                {/* Same layout as the channel cards: name, then a short info line. */}
                                <MetaLine items={counts} />
                                <div className="mt-2 empty:hidden">
                                    <OtherGroups otherGroups={member.otherGroups} />
                                </div>
                            </div>
                        </Link>
                    </Card>
                );
            })}
        </div>
    );
}
