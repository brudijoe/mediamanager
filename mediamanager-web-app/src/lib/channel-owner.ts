import type { ArtistWithMembersDto } from "@/api/artists";
import type { VideoDto } from "@/types/types";

/** The artist with this saved channel, e.g. a video's `artistChannelId`. */
export function findChannelOwner(artists: ArtistWithMembersDto[], artistChannelId: number | null): ArtistWithMembersDto | undefined {
    return artists.find((artist) => artist.youtubeChannels.some((channel) => channel.id === artistChannelId));
}

/**
 * The video's saved artist, else the one whose saved channel uploaded it: an open video often
 * has no saved artist yet (ADR 0046). Shared, so the app and the extension preselect the same one.
 */
export function findVideoArtistId(artists: ArtistWithMembersDto[], video: Pick<VideoDto, "artistId" | "artistChannelId">): number | null {
    return video.artistId ?? findChannelOwner(artists, video.artistChannelId)?.id ?? null;
}
