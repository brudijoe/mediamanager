import { Navigate } from "react-router";
import { CircleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { memberPath } from "@/lib/slug";
import { memberParents } from "../artist/artist-breadcrumb";
import { ArtistSectionHeader } from "../artist/artist-section-header";
import { ChannelList } from "../youtube-channel/channel-list";
import { memberChannelsOf } from "./member-channels";
import { useRouteMember } from "./use-route-member";

/** "/artists/:artist/members/:member/channels": the YouTube channels the member runs. */
export function MemberChannelsPage() {
    const { artist, member } = useRouteMember();

    if (!member) {
        return <EmptyState icon={CircleAlert} title="Member not found" />;
    }

    const channels = memberChannelsOf(artist, member.id);
    // The member page only shows this card when there are channels, so an old link leads back there.
    if (channels.length === 0) {
        return <Navigate to={memberPath(artist.name, member.name)} replace />;
    }

    return (
        <div className="space-y-3">
            <ArtistSectionHeader
                parents={memberParents(artist.name, member.name)}
                current="Channels"
                title={`${member.name} channels`}
            />
            <ChannelList artistName={artist.name} channels={channels} listLabel={`${member.name} channels`} />
        </div>
    );
}
