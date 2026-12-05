import { Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/common/empty-state";
import { Link } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { getArtistSlug } from "@/lib/slug";
import { useLinks } from "@/hooks/useLinks";

interface ArtistListProps {
  artists: ArtistWithMembersDto[];
}

export function ArtistList({ artists }: ArtistListProps) {
  const { data: links = [] } = useLinks();

  if (artists.length === 0) {
    return <EmptyState icon={Users} title="No artists in this category yet." />;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {artists.map((artist) => {
        const videoCount = links.filter(
          (link) => link.artistId === artist.id && link.status === "watched"
        ).length;
        return (
          <Card key={artist.id} className="p-0">
            <Link
              to={`/artists/${getArtistSlug(artist.name)}`}
              className="block h-auto w-full rounded-xl p-4 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label={`Open ${artist.name}`}
            >
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="truncate font-semibold">{artist.name}</span>
                <span className="text-sm text-muted-foreground">
                  {artist.genre ?? "Genre not set"} · {videoCount}{" "}
                  {videoCount === 1 ? "video" : "videos"}
                </span>
              </span>
            </Link>
          </Card>
        );
      })}
    </div>
  );
}
