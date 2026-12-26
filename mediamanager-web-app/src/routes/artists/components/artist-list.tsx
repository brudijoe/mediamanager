import { Music, Users } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import type { ArtistWithMembersDto } from "@/api/artists";
import { artistPath } from "@/lib/slug";
import { useVideos } from "@/hooks/useVideos";
import { useAlbums } from "@/hooks/useAlbums";
import { listenedAlbumsOf, releaseCountLabel } from "@/lib/album";
import { ArtistRatings } from "./artist-ratings";
import { watchedVideosOf } from "./videos/watched-videos";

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

function videoCountLabel(count: number) {
  if (count === 1) {
    return "1 video";
  }
  return `${count} videos`;
}

function memberCountLabel(count: number) {
  if (count === 1) {
    return "1 member";
  }
  return `${count} members`;
}

export function ArtistList({ artists }: ArtistListProps) {
  const { data: videos = [] } = useVideos();
  const { data: albums = [] } = useAlbums();

  if (artists.length === 0) {
    return <EmptyState icon={Users} color="members" title="No artists yet" />;
  }

  const sortedArtists = artists
    .map((artist) => ({
      artist,
      videoCount: watchedVideosOf(videos, artist.id).length,
      releaseCount: listenedAlbumsOf(albums, artist.id).length,
    }))
    .sort(sortByVideoCountThenName);

  return (
    <SectionCardGrid label="Artists">
      {sortedArtists.map(({ artist, videoCount, releaseCount }) => (
        <SectionCard
          key={artist.id}
          to={artistPath(artist.name)}
          linkLabel={artist.isMusicOnly ? `Open ${artist.name} (music only)` : `Open ${artist.name}`}
          labelIcon={artist.isMusicOnly && <Music aria-hidden="true" className="size-4 text-section-music" />}
          // The official channel's picture makes an artist quicker to spot than its name.
          picture={<ProfilePicture imageFile={artist.imageFile} name={artist.name} placeholderIcon={Users} className="size-16" />}
          label={artist.name}
          meta={
            <MetaLine
              items={[
                // "0 videos" and "0 releases" say nothing, and most artists have only one of both.
                videoCount > 0 && videoCountLabel(videoCount),
                releaseCount > 0 && releaseCountLabel(releaseCount),
                // A solo artist is their own only member, so the count says nothing.
                artist.type !== "solo" && !artist.isMusicOnly && memberCountLabel(artist.members.length),
              ]}
            />
          }
        >
          <ArtistRatings videoRating={artist.videoRating} musicRating={artist.musicRating} />
        </SectionCard>
      ))}
    </SectionCardGrid>
  );
}
