import { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ArtistMusicPage } from "../music/artist-music-page";
import { ArtistVideosPage } from "../videos/artist-videos-page";
import { YouTubeChannelsTab } from "./youtube-channels-tab";
import { MemberList } from "../members/member-list";
import { RelatedArtists } from "../related/related-artists";
import { getRelatedArtists } from "../related/related-artists-data";
import { useArtists } from "@/hooks/useArtists";
import { artistTabs, type ArtistTab } from "@/lib/slug";

/**
 * Reads ?tab= from the URL. Unknown or missing values open the videos tab.
 * The related tab is hidden without related artists, so an old link to it opens videos too.
 */
function readTab(value: string | null, hasRelated: boolean): ArtistTab {
  const tab = artistTabs.find((item) => item === value);
  if (!tab) {
    return "videos";
  }
  if (tab === "related" && !hasRelated) {
    return "videos";
  }
  return tab;
}

// ArtistDetailLayout already handles a missing artist, so `artist` is always set here.
export function ArtistDetailPage() {
  const artist = useOutletContext<ArtistWithMembersDto>();
  // The tab lives in the URL, so coming back from an album or member page opens the same tab.
  const [searchParams, setSearchParams] = useSearchParams();
  // Like "Only disbanded" on the artists page: former members stay hidden until asked for.
  const [showFormer, setShowFormer] = useState(false);
  // Already cached by ArtistDetailLayout, so this does not load the artists again.
  const { data: allArtists = [] } = useArtists();
  const hasRelated = getRelatedArtists(artist, allArtists).length > 0;
  const selectedTab = readTab(searchParams.get("tab"), hasRelated);
  const hasFormer = artist.members.some((member) => member.status === "former");
  // The switch state survives a change to another artist, which may have no former members.
  const onlyFormer = showFormer && hasFormer;

  function selectTab(tab: ArtistTab) {
    const nextParams = new URLSearchParams(searchParams);
    if (tab === "videos") {
      nextParams.delete("tab");
    } else {
      nextParams.set("tab", tab);
    }
    // replace: switching tabs should not fill the browser history.
    setSearchParams(nextParams, { replace: true });
  }

  return (
    <div>
      <Tabs value={selectedTab} onValueChange={(value) => selectTab(readTab(value as string, hasRelated))} orientation="horizontal">
        <div className="flex flex-wrap items-center gap-3">
          <TabsList>
            <TabsTrigger value="videos">Videos</TabsTrigger>
            <TabsTrigger value="music">Music</TabsTrigger>
            <TabsTrigger value="youtube">YouTube</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
            {/* Most artists share no members with others, so the tab only appears once it has content. */}
            {hasRelated && <TabsTrigger value="related">Related</TabsTrigger>}
          </TabsList>
          {/* The switch only filters members, and without former members it would only lead to an empty list. */}
          {selectedTab === "members" && hasFormer && (
            <Field orientation="horizontal" className="w-auto items-center gap-2">
              <Switch id="only-former" checked={onlyFormer} onCheckedChange={setShowFormer} />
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
          <MemberList artist={artist} showFormer={onlyFormer} />
        </TabsContent>

        <TabsContent value="related" className="mt-6">
          <RelatedArtists artist={artist} allArtists={allArtists} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
