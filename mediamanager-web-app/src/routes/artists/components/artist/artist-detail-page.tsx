import { useOutletContext } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { getArtistSlug } from "@/lib/slug";
import { Link } from "react-router";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { useLinks } from "@/hooks/useLinks";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { ArtistMusicPage } from "../music/artist-music-page";
import { YouTubeChannelsTab } from "./youtube-channels-tab";

export function ArtistDetailPage() {
  const artist = useOutletContext<ArtistWithMembersDto>();
  const { data: links = [] } = useLinks();
  const artistSlug = getArtistSlug(artist.name);
  const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});

  if (!artist) {
    return <div>Artist not found</div>;
  }

  // Get videos by year
  const videosByYear = new Map<string, typeof links>();
  links
    .filter((link) => link.artistId === artist.id && link.status === "watched")
    .forEach((link) => {
      const year = link.publishedAt?.slice(0, 4) ?? "Unknown year";
      if (!videosByYear.has(year)) {
        videosByYear.set(year, []);
      }
      videosByYear.get(year)!.push(link);
    });

  const sortedVideoYears = Array.from(videosByYear.keys()).sort((first, second) => {
    if (first === "Unknown year") return 1;
    if (second === "Unknown year") return -1;
    return second.localeCompare(first);
  });

  return (
    <div className="p-6">
      <Tabs defaultValue="videos" orientation="horizontal">
        <TabsList>
          <TabsTrigger value="videos">Videos</TabsTrigger>
          <TabsTrigger value="music">Music</TabsTrigger>
          <TabsTrigger value="youtube">YouTube</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>

        {/* Videos Tab */}
        <TabsContent value="videos" className="mt-6">
          <div className="space-y-3">
            {sortedVideoYears.length > 0 ? (
              sortedVideoYears.map((year) => {
                const videosInYear = videosByYear.get(year) || [];
                const isExpanded = expandedYears[`video-${year}`];

                return (
                  <Card
                    key={year}
                    className="p-4 cursor-pointer hover:bg-accent transition-colors"
                    onClick={() =>
                      setExpandedYears((prev) => ({
                        ...prev,
                        [`video-${year}`]: !prev[`video-${year}`],
                      }))
                    }
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{year}</span>
                      <span className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">
                          {videosInYear.length} {videosInYear.length === 1 ? "video" : "videos"}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </div>

                    {isExpanded && (
                      <div className="pt-4 space-y-2">
                        {videosInYear.slice(0, 5).map((video) => (
                          <Link
                            key={video.id}
                            to={`/artists/${artistSlug}/videos_by_year/${year}/${video.id}`}
                            className="text-sm p-2 rounded hover:bg-muted transition-colors block truncate"
                          >
                            {video.title}
                          </Link>
                        ))}
                        {videosInYear.length > 5 && (
                          <Link
                            to={`/artists/${artistSlug}/videos`}
                            className="text-sm p-2 text-blue-600 hover:text-blue-700 block"
                          >
                            View all {videosInYear.length} videos from {year}
                          </Link>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })
            ) : (
              <Card className="p-6 text-center">
                <p className="text-muted-foreground">No watched videos yet</p>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="music" className="mt-6">
          <ArtistMusicPage />
        </TabsContent>

        {/* YouTube Tab */}
        <TabsContent value="youtube" className="mt-6">
          <YouTubeChannelsTab artist={artist} />
        </TabsContent>

        {/* Members Tab */}
        <TabsContent value="members" className="mt-6">
          <div className="space-y-3">
            {artist.members?.length ? (
              artist.members.map((member) => (
                <Card
                  key={member.id}
                  className="p-4 hover:bg-accent transition-colors"
                >
                  <Link
                    to={`/artists/${artistSlug}/members/${member.id}`}
                    className="block"
                  >
                    <p className="font-semibold">{member.name}</p>
                    <p className="text-sm text-muted-foreground capitalize">
                      {member.status === "active" ? "Active" : "Former"} member
                    </p>
                  </Link>
                </Card>
              ))
            ) : (
              <Card className="p-6 text-center">
                <p className="text-muted-foreground">No members found</p>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
