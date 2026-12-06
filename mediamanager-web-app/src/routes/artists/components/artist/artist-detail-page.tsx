import { useState } from "react";
import { useOutletContext } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ArtistMusicPage } from "../music/artist-music-page";
import { ArtistVideosPage } from "../videos/artist-videos-page";
import { YouTubeChannelsTab } from "./youtube-channels-tab";
import { MemberList } from "../members/member-list";

// ArtistDetailLayout already handles a missing artist, so `artist` is always set here.
export function ArtistDetailPage() {
  const artist = useOutletContext<ArtistWithMembersDto>();
  const [selectedTab, setSelectedTab] = useState("videos");
  // Like "Only disbanded" on the artists page: former members stay hidden until asked for.
  const [showFormer, setShowFormer] = useState(false);

  return (
    <div>
      <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as string)} orientation="horizontal">
        <div className="flex flex-wrap items-center gap-3">
          <TabsList>
            <TabsTrigger value="videos">Videos</TabsTrigger>
            <TabsTrigger value="music">Music</TabsTrigger>
            <TabsTrigger value="youtube">YouTube</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
          </TabsList>
          {/* The switch only filters members, so it is only shown on that tab. */}
          {selectedTab === "members" && (
            <Field orientation="horizontal" className="w-auto items-center gap-2">
              <Switch id="only-former" checked={showFormer} onCheckedChange={setShowFormer} />
              <FieldLabel htmlFor="only-former" className="font-normal">
                Only former
              </FieldLabel>
            </Field>
          )}
        </div>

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
          <MemberList artist={artist} showFormer={showFormer} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
