import { Music, Users } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import type { ArtistWithMembersDto } from "@/api/artists";
import { compareNames } from "@/lib/compare-names";
import { artistPath } from "@/lib/slug";
import { countLabel } from "@/lib/count-label";
import { ArtistRatings } from "./artist-ratings";

type ArtistListProps = {
  artists: ArtistWithMembersDto[];
};

// Favorite artists usually have the most videos, so they come first.
// Ties (including 0 videos) fall back to alphabetical order.
function sortByVideoCountThenName(
  a: ArtistWithMembersDto,
  b: ArtistWithMembersDto
): number {
  if (a.videoCount !== b.videoCount) {
    return b.videoCount - a.videoCount;
  }
  return compareNames(a.name, b.name);
}

export function ArtistList({ artists }: ArtistListProps) {
  if (artists.length === 0) {
    return <EmptyState icon={Users} color="members" title="No artists yet" />;
  }

  const sortedArtists = [...artists].sort(sortByVideoCountThenName);

  return (
    <SectionCardGrid label="Artists">
      {sortedArtists.map((artist) => (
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
                artist.videoCount > 0 && countLabel(artist.videoCount, "video", "videos"),
                artist.releaseCount > 0 && countLabel(artist.releaseCount, "release", "releases"),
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
