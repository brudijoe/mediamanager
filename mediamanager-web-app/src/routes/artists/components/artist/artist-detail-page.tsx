import { useOutletContext } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { getArtistSlug } from "@/lib/slug";
import { Link } from "react-router";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export function ArtistDetailPage() {
  const artist = useOutletContext<ArtistWithMembersDto>();

  if (!artist) {
    return <div>Artist not found</div>;
  }

  const artistSlug = getArtistSlug(artist.name);

  return (
    <div className="p-6">
      {/* Tabs for Videos and Music */}
      <Tabs defaultValue="videos" orientation="horizontal">
        <TabsList>
          <TabsTrigger value="videos">Videos</TabsTrigger>
          <TabsTrigger value="music">Music</TabsTrigger>
          <TabsTrigger value="youtube">YouTube Channels</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>

        {/* Videos Tab */}
        <TabsContent value="videos" className="mt-6">
          <div>
            <p className="text-muted-foreground mb-6">
              View your watched videos organized by year
            </p>
            <Link
              to={`/artists/${artistSlug}/videos`}
              className="inline-block px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              View All Videos
            </Link>
          </div>
        </TabsContent>

        {/* Music Tab */}
        <TabsContent value="music" className="mt-6">
          <div>
            <p className="text-muted-foreground mb-6">
              View your listened music organized by year
            </p>
            <Link
              to={`/artists/${artistSlug}/music`}
              className="inline-block px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              View All Music
            </Link>
          </div>
        </TabsContent>

        {/* YouTube Channels Tab */}
        <TabsContent value="youtube" className="mt-6">
          <div className="space-y-4">
            {artist.youtubeChannels?.length ? (
              artist.youtubeChannels.map((channel) => (
                <Link
                  key={channel.id}
                  to={`/artists/${artistSlug}/youtube_channels/${channel.id}`}
                  className="block p-4 border rounded hover:bg-gray-50"
                >
                  <p className="font-semibold">{channel.name}</p>
                  <p className="text-sm text-gray-600">{channel.url}</p>
                </Link>
              ))
            ) : (
              <p className="text-gray-600">No YouTube channels found</p>
            )}
          </div>
        </TabsContent>

        {/* Members Tab */}
        <TabsContent value="members" className="mt-6">
          <div className="space-y-4">
            {artist.members?.length ? (
              artist.members.map((member) => (
                <Link
                  key={member.id}
                  to={`/artists/${artistSlug}/members/${member.id}`}
                  className="block p-4 border rounded hover:bg-gray-50"
                >
                  <p className="font-semibold">{member.name}</p>
                  <p className="text-sm text-gray-600">{member.status}</p>
                </Link>
              ))
            ) : (
              <p className="text-gray-600">No members found</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
