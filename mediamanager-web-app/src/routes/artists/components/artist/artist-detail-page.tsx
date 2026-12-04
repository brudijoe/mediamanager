import { useOutletContext } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { getArtistSlug } from "@/lib/slug";
import { Link } from "react-router";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { ArtistMusicPage } from "../music/artist-music-page";
import { ArtistVideosPage } from "../videos/artist-videos-page";
import { YouTubeChannelsTab } from "./youtube-channels-tab";

export function ArtistDetailPage() {
  const artist = useOutletContext<ArtistWithMembersDto>();
  const artistSlug = getArtistSlug(artist.name);

  if (!artist) {
    return <div>Artist not found</div>;
  }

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
          <ArtistVideosPage />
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
