import { useParams, useOutletContext } from "react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import {
    useCreateMember,
    useUpdateMember,
    useDeleteMember,
    useCreateYouTubeChannel,
    useUpdateYouTubeChannel,
    useDeleteYouTubeChannel,
} from "@/hooks/useArtists";
import { MemberFormDialog } from "@/routes/artists/components/member/member-form-dialog";
import { DeleteMemberDialog } from "@/routes/artists/components/member/delete-member-dialog";
import { YouTubeChannelFormDialog } from "@/routes/artists/components/youtube-channel/channel-form-dialog";
import { DeleteYouTubeChannelDialog } from "@/routes/artists/components/youtube-channel/delete-channel-dialog";
import type { ArtistWithMembersDto, MemberDto, YouTubeChannelDto, YouTubeChannelInput } from "@/api/artists";
import { DialogOpenYouTubeLink } from "@/pages/dialog-open-youtube-link";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp } from "lucide-react";

type MemberSave = (
    input: { name: string; status: "active" | "former"; aliases: string[] },
    onSuccess: () => void,
) => void;
type YouTubeChannelSave = (input: YouTubeChannelInput, onSuccess: () => void) => void;

/**
 * Artist detail page - displays members and YouTube channels for a specific artist.
 * This is the default view when visiting /artists/:artistId
 */
export function ArtistDetailPage() {
    const { artistId } = useParams<{ artistId: string }>();
    const { artist } = useOutletContext<{ artist: ArtistWithMembersDto }>();
    const [expandedMembersId, setExpandedMembersId] = useState<boolean>(false);
    const [expandedChannelsId, setExpandedChannelsId] = useState<boolean>(false);

    const createMemberMutation = useCreateMember();
    const updateMemberMutation = useUpdateMember();
    const deleteMemberMutation = useDeleteMember();
    const createChannelMutation = useCreateYouTubeChannel();
    const updateChannelMutation = useUpdateYouTubeChannel();
    const deleteChannelMutation = useDeleteYouTubeChannel();

    if (!artistId) {
        return <div className="text-center py-8">Invalid artist ID</div>;
    }

    const artistIdNum = Number(artistId);

    function editMember(member: MemberDto): MemberSave {
        return (input, onSuccess) =>
            updateMemberMutation.mutate({ id: member.id, ...input }, { onSuccess });
    }

    function removeMember(id: number, onSuccess: () => void) {
        deleteMemberMutation.mutate(id, { onSuccess });
    }

    function editYouTubeChannel(channel: YouTubeChannelDto): YouTubeChannelSave {
        return (input, onSuccess) =>
            updateChannelMutation.mutate({ ...input, id: channel.id }, { onSuccess });
    }

    function removeYouTubeChannel(id: number, onSuccess: () => void) {
        deleteChannelMutation.mutate(id, { onSuccess });
    }

    return (
        <div className="space-y-6">
            {/* Members Section */}
            <Card className="p-4">
                <Collapsible open={expandedMembersId} onOpenChange={setExpandedMembersId}>
                    <div className="flex items-center justify-between">
                        <CollapsibleTrigger className="flex-1 text-left">
                            <Button variant="ghost" className="h-auto p-0 font-semibold w-full justify-start">
                                <span className="text-lg">Members ({artist.members.length})</span>
                                {expandedMembersId ? (
                                    <ChevronUp className="ml-2 h-4 w-4" />
                                ) : (
                                    <ChevronDown className="ml-2 h-4 w-4" />
                                )}
                            </Button>
                        </CollapsibleTrigger>
                        <MemberFormDialog
                            artistId={artistIdNum}
                            isPending={createMemberMutation.isPending}
                            error={createMemberMutation.error?.message}
                            onSave={(_, input, onSuccess) => {
                                createMemberMutation.mutate(
                                    { artistId: artistIdNum, ...input },
                                    { onSuccess }
                                );
                            }}
                        />
                    </div>

                    <CollapsibleContent className="pt-4 space-y-2">
                        {artist.members.length > 0 ? (
                            <ul className="space-y-2">
                                {artist.members.map((member: MemberDto) => (
                                    <li
                                        key={member.id}
                                        className="flex items-center justify-between p-2 border rounded-md"
                                    >
                                        <div>
                                            <p className="font-medium">{member.name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {member.status === "active" ? "Active" : "Former"}
                                            </p>
                                        </div>
                                        <div className="flex gap-1">
                                            <MemberFormDialog
                                                artistId={artistIdNum}
                                                member={member}
                                                isPending={updateMemberMutation.isPending}
                                                error={updateMemberMutation.error?.message}
                                                onSave={(_, input, onSuccess) => {
                                                    editMember(member)(input, onSuccess);
                                                }}
                                            />
                                            <DeleteMemberDialog
                                                member={member}
                                                isPending={deleteMemberMutation.isPending}
                                                error={deleteMemberMutation.error?.message}
                                                onDelete={removeMember}
                                            />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-muted-foreground">No members added yet.</p>
                        )}
                    </CollapsibleContent>
                </Collapsible>
            </Card>

            {/* YouTube Channels Section */}
            <Card className="p-4">
                <Collapsible open={expandedChannelsId} onOpenChange={setExpandedChannelsId}>
                    <div className="flex items-center justify-between">
                        <CollapsibleTrigger className="flex-1 text-left">
                            <Button variant="ghost" className="h-auto p-0 font-semibold w-full justify-start">
                                <span className="text-lg">
                                    YouTube Channels ({artist.youtubeChannels.length})
                                </span>
                                {expandedChannelsId ? (
                                    <ChevronUp className="ml-2 h-4 w-4" />
                                ) : (
                                    <ChevronDown className="ml-2 h-4 w-4" />
                                )}
                            </Button>
                        </CollapsibleTrigger>
                        <YouTubeChannelFormDialog
                            artistId={artistIdNum}
                            isPending={createChannelMutation.isPending}
                            error={createChannelMutation.error?.message}
                            onSave={(_, input, onSuccess) => {
                                createChannelMutation.mutate(
                                    { artistId: artistIdNum, ...input },
                                    { onSuccess }
                                );
                            }}
                        />
                    </div>

                    <CollapsibleContent className="pt-4 space-y-2">
                        {artist.youtubeChannels.length > 0 ? (
                            <ul className="space-y-2">
                                {artist.youtubeChannels.map((channel: YouTubeChannelDto) => (
                                    <li
                                        key={channel.id}
                                        className="flex items-center justify-between p-2 border rounded-md"
                                    >
                                        <DialogOpenYouTubeLink
                                            url={channel.url}
                                            dialogTitle={`Open ${channel.name} on YouTube?`}
                                            dialogDescription="You are about to leave Mediamanager and open this channel on YouTube."
                                        >
                                            {(openDialog) => (
                                                <Button
                                                    type="button"
                                                    variant="link"
                                                    className="justify-start p-0"
                                                    onClick={() => openDialog()}
                                                >
                                                    {channel.name}
                                                </Button>
                                            )}
                                        </DialogOpenYouTubeLink>
                                        <div className="flex gap-1">
                                            <YouTubeChannelFormDialog
                                                artistId={artistIdNum}
                                                channel={channel}
                                                isPending={updateChannelMutation.isPending}
                                                error={updateChannelMutation.error?.message}
                                                onSave={(channelArtistId, input, onSuccess) => {
                                                    if (channelArtistId === artistIdNum) {
                                                        editYouTubeChannel(channel)(input, onSuccess);
                                                    }
                                                }}
                                            />
                                            <DeleteYouTubeChannelDialog
                                                channel={channel}
                                                isPending={deleteChannelMutation.isPending}
                                                error={deleteChannelMutation.error?.message}
                                                onDelete={removeYouTubeChannel}
                                            />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                No YouTube channels added yet.
                            </p>
                        )}
                    </CollapsibleContent>
                </Collapsible>
            </Card>
        </div>
    );
}
