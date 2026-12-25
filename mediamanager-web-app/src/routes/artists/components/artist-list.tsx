import { Users } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import type { ArtistWithMembersDto } from "@/api/artists";
import { artistPath } from "@/lib/slug";
import { useVideos } from "@/hooks/useVideos";
import { useAlbums } from "@/hooks/useAlbums";
import { listenedAlbumsOf, releaseCountLabel, songsOf } from "@/lib/album";
import { averageRating } from "@/lib/seen-videos";
import { officialChannelImageFile } from "@/lib/youtube-channel-type";
import { ArtistRatings } from "./artist-ratings";
import { watchedVideosOf } from "./videos/watched-videos";

type ArtistListProps = {
  artists: ArtistWithMembersDto[];
};

type ArtistWithVideoCount = {
  artist: ArtistWithMembersDto;
  videoCount: number;
  releaseCount: number;
  /** The same averages as on the artist's details page; null when nothing is rated. */
  videoRating: number | null;
  musicRating: number | null;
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
    .map((artist) => {
      const watchedVideos = watchedVideosOf(videos, artist.id);
      const listenedAlbums = listenedAlbumsOf(albums, artist.id);
      return {
        artist,
        videoCount: watchedVideos.length,
        releaseCount: listenedAlbums.length,
        videoRating: averageRating(watchedVideos),
        musicRating: averageRating(songsOf(listenedAlbums)),
      };
    })
    .sort(sortByVideoCountThenName);

  return (
    <SectionCardGrid label="Artists">
      {sortedArtists.map(({ artist, videoCount, releaseCount, videoRating, musicRating }) => (
        <SectionCard
          key={artist.id}
          to={artistPath(artist.name)}
          linkLabel={`Open ${artist.name}`}
          // The official channel's picture makes an artist quicker to spot than its name.
          picture={<ProfilePicture imageFile={officialChannelImageFile(artist)} name={artist.name} placeholderIcon={Users} className="size-12" />}
          label={artist.name}
          meta={
            <MetaLine
              items={[
                videoCountLabel(videoCount),
                releaseCountLabel(releaseCount),
                // A solo artist is their own only member, so the count says nothing.
                artist.type !== "solo" && memberCountLabel(artist.members.length),
              ]}
            />
          }
        >
          <div className="mt-1">
            <ArtistRatings videoRating={videoRating} musicRating={musicRating} />
          </div>
        </SectionCard>
      ))}
    </SectionCardGrid>
  );
}
