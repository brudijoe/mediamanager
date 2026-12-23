import { User, Users } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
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
        <SectionCardGrid label={`${artist.name} members`}>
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
                    <SectionCard
                        key={member.id}
                        to={memberPath(artist.name, member.name)}
                        linkLabel={`Open ${member.name}`}
                        picture={<ProfilePicture imageFile={member.imageFile} name={member.name} placeholderIcon={User} focus={{ x: member.imageFocusX, y: member.imageFocusY }} className="size-12" />}
                        label={member.name}
                        meta={<MetaLine items={counts} />}
                    >
                        <div className="mt-2 empty:hidden">
                            <OtherGroups otherGroups={member.otherGroups} />
                        </div>
                    </SectionCard>
                );
            })}
        </SectionCardGrid>
    );
}
