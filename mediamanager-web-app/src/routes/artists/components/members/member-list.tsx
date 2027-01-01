import { User, Users } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { countLabel } from "@/lib/count-label";
import { memberPath } from "@/lib/slug";
import { memberChannelsOf } from "./member-channels";
import { OtherGroups } from "./other-groups";

type MemberListProps = {
    artist: ArtistWithMembersDto;
    /** true = only former members, false = only active members. */
    showFormer: boolean;
};

/** The artist's members: one card per member with picture, name and counts. */
export function MemberList({ artist, showFormer }: MemberListProps) {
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
                const counts = [
                    countLabel(member.videoCount, "video", "videos"),
                    countLabel(member.highlightCount, "highlight", "highlights"),
                ];
                // Most members run no channel, so "0 channels" would only be noise.
                const channelCount = memberChannelsOf(artist, member.id).length;
                if (channelCount > 0) {
                    counts.push(countLabel(channelCount, "channel", "channels"));
                }

                return (
                    <SectionCard
                        key={member.id}
                        to={memberPath(artist.name, member.name)}
                        linkLabel={`Open ${member.name}`}
                        picture={<ProfilePicture imageFile={member.imageFile} name={member.name} placeholderIcon={User} focus={{ x: member.imageFocusX, y: member.imageFocusY }} className="size-16" />}
                        label={member.name}
                        meta={<MetaLine items={counts} />}
                    >
                        <OtherGroups otherGroups={member.otherGroups} />
                    </SectionCard>
                );
            })}
        </SectionCardGrid>
    );
}
