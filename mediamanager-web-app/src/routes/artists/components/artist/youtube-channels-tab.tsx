import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";
import { Video } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/common/empty-state";
import { useCreateYouTubeChannel, useDeleteYouTubeChannel, useUpdateYouTubeChannel } from "@/hooks/useArtists";
import { displayYouTubeChannelUrl } from "@/lib/youtube-channel-url";
import { YouTubeChannelFormDialog } from "../youtube-channel/channel-form-dialog";
import { DeleteYouTubeChannelDialog } from "../youtube-channel/delete-channel-dialog";

function YouTubeChannelRow({ channel }: { channel: YouTubeChannelDto }) {
  const update = useUpdateYouTubeChannel();
  const remove = useDeleteYouTubeChannel();

  return (
    <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <a
        href={channel.url}
        target="_blank"
        rel="noopener noreferrer"
        className="min-w-0 flex-1 hover:underline"
      >
        <p className="font-semibold break-words">{channel.name}</p>
        <p className="text-sm text-muted-foreground break-all">{displayYouTubeChannelUrl(channel.url)}</p>
      </a>
      <div className="flex shrink-0 gap-2">
        <YouTubeChannelFormDialog
          artistId={channel.artistId}
          channel={channel}
          isPending={update.isPending}
          error={update.error?.message}
          onSave={(_, input, onSuccess) => update.mutate({ id: channel.id, ...input }, { onSuccess })}
        />
        <DeleteYouTubeChannelDialog
          channel={channel}
          isPending={remove.isPending}
          error={remove.error?.message}
          onDelete={(id, onSuccess) => remove.mutate(id, { onSuccess })}
        />
      </div>
    </Card>
  );
}

export function YouTubeChannelsTab({ artist }: { artist: ArtistWithMembersDto }) {
  const create = useCreateYouTubeChannel();

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <YouTubeChannelFormDialog
          artistId={artist.id}
          isPending={create.isPending}
          error={create.error?.message}
          onSave={(artistId, input, onSuccess) => create.mutate({ artistId, ...input }, { onSuccess })}
        />
      </div>
      {artist.youtubeChannels.length ? (
        artist.youtubeChannels.map((channel) => <YouTubeChannelRow key={channel.id} channel={channel} />)
      ) : (
        <EmptyState icon={Video} title="No YouTube channels found" />
      )}
    </div>
  );
}
