import { Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/common/empty-state";
import { ProfilePicture } from "@/components/common/profile-picture";
import { Link } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { artistPath } from "@/lib/slug";
import { useVideos } from "@/hooks/useVideos";
import { useAlbums } from "@/hooks/useAlbums";
import { listenedAlbumsOf, releaseCountLabel } from "@/lib/album";
import { officialChannelImageFile } from "@/lib/youtube-channel-type";

type ArtistListProps = {
  artists: ArtistWithMembersDto[];
};

type ArtistWithVideoCount = {
  artist: ArtistWithMembersDto;
  videoCount: number;
  releaseCount: number;
};

// Favorite artists usually have the most videos, so they come first.
// Ties (including 0 videos) fall back to alphabetical order.
function sortByVideoCountThenName(
  a: ArtistWithVideoCount,
  b: ArtistWithVideoCount
): number {
  if (a.videoCount !== b.videoCount) {
    return b.videoCount - a.videoCount;
  }
  return a.artist.name.localeCompare(b.artist.name, undefined, {
    sensitivity: "base",
  });
}

export function ArtistList({ artists }: ArtistListProps) {
  const { data: videos = [] } = useVideos();
  const { data: albums = [] } = useAlbums();

  if (artists.length === 0) {
    return <EmptyState icon={Users} title="No artists in this category yet." />;
  }

  const sortedArtists = artists
    .map((artist) => {
      const videoCount = videos.filter(
        (video) => video.artistId === artist.id && video.status === "watched"
      ).length;
      const releaseCount = listenedAlbumsOf(albums, artist.id).length;
      return { artist, videoCount, releaseCount };
    })
    .sort(sortByVideoCountThenName);

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {sortedArtists.map(({ artist, videoCount, releaseCount }) => (
        <Card key={artist.id} className="p-0">
          <Link
            to={artistPath(artist.name)}
            className="flex h-auto w-full items-center gap-3 rounded-xl p-4 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label={`Open ${artist.name}`}
          >
            {/* The official channel's picture makes an artist quicker to spot than its name. */}
            <ProfilePicture
              imageFile={officialChannelImageFile(artist)}
              name={artist.name}
              placeholderIcon={Users}
              className="size-12"
            />
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
              <span className="truncate font-semibold">{artist.name}</span>
              <span className="text-sm text-muted-foreground">
                {videoCount}{" "}
                {videoCount === 1 ? "video" : "videos"}
                {/* Most artists have no music yet, so "0 releases" is left out. */}
                {releaseCount > 0 && ` · ${releaseCountLabel(releaseCount)}`}
              </span>
            </span>
          </Link>
        </Card>
      ))}
    </div>
  );
}
