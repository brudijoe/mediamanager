import type { ReactNode } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import { Music, Network, Tv, Users, Video } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Toolbar } from "@/components/layout/toolbar";
import { Tabs, TabsList, TabsContent } from "@/components/ui/tabs";
import { ArtistMusicPage } from "../music/artist-music-page";
import { ImportReleasesDialog } from "../music/import-releases-dialog";
import { MusicFilters } from "../music/music-filters";
import { MemberFilters } from "../members/member-filters";
import { useOnlyFormerParam } from "../members/member-filter-params";
import { AddYouTubeChannelDialog } from "../youtube-channel/add-channel-dialog";
import { VideoFilters } from "../videos/video-filters";
import { ArtistVideosPage } from "../videos/artist-videos-page";
import { ArtistTabTrigger } from "./artist-tab-trigger";
import { ChannelsTab } from "./channels-tab";
import { MemberList } from "../members/member-list";
import { RelatedArtists } from "../related/related-artists";
import { getRelatedArtists } from "../related/related-artists-data";
import { useAlbums } from "@/hooks/useAlbums";
import { useArtists } from "@/hooks/useArtists";
import { useVideos } from "@/hooks/useVideos";
import { listenedAlbumsOf } from "@/lib/album";
import { artistTabs, type ArtistTab } from "@/lib/slug";

/**
 * Reads ?tab= from the URL. Unknown or missing values open the videos tab.
 * The related tab is hidden without related artists, so an old link to it opens videos too.
 */
function readTab(value: string | null, hasRelated: boolean): ArtistTab {
  // The channels tab used to be called "youtube"; old bookmarks still open it.
  if (value === "youtube") {
    return "channels";
  }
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
  const { onlyFormer: onlyFormerChosen } = useOnlyFormerParam();
  // Already cached by ArtistDetailLayout, so this does not load the artists again.
  const { data: allArtists = [] } = useArtists();
  const relatedArtists = getRelatedArtists(artist, allArtists);
  const hasRelated = relatedArtists.length > 0;
  // Shared with the videos and music tabs, so the counts need no extra request.
  const { data: videos } = useVideos();
  const { data: albums } = useAlbums();
  // Same lists as in the tabs: watched videos and listened releases (the rest stays on the main pages).
  const videoCount = videos?.filter((video) => video.artistId === artist.id && video.status === "watched").length;
  const releaseCount = albums ? listenedAlbumsOf(albums, artist.id).length : undefined;
  const selectedTab = readTab(searchParams.get("tab"), hasRelated);
  const hasFormer = artist.members.some((member) => member.status === "former");
  // An old link may ask for former members of an artist that has none.
  const onlyFormer = onlyFormerChosen && hasFormer;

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

  // Filters and the main action of the open tab, on the right of the tabs like on every page.
  let filters: ReactNode = null;
  let action: ReactNode = null;
  if (selectedTab === "videos") {
    filters = <VideoFilters />;
  }
  if (selectedTab === "music") {
    filters = <MusicFilters />;
    action = (
      <ImportReleasesDialog
        artistId={artist.id}
        artistName={artist.name}
        hasYouTubeChannel={artist.youtubeChannels.length > 0}
      />
    );
  }
  if (selectedTab === "channels") {
    action = <AddYouTubeChannelDialog artistId={artist.id} />;
  }
  // Without former members the filter would only lead to an empty list.
  if (selectedTab === "members" && hasFormer) {
    filters = <MemberFilters />;
  }

  return (
    <div>
      <Tabs value={selectedTab} onValueChange={(value) => selectTab(readTab(value as string, hasRelated))} orientation="horizontal">
        <Toolbar filters={filters} action={action}>
          {/* Wraps into a second row on phones when the related tab is shown too. */}
          <TabsList className="flex-wrap group-data-horizontal/tabs:h-auto">
            <ArtistTabTrigger value="videos" icon={Video} label="Videos" count={videoCount} />
            <ArtistTabTrigger value="music" icon={Music} label="Music" count={releaseCount} />
            <ArtistTabTrigger value="channels" icon={Tv} label="Channels" count={artist.youtubeChannels.length} />
            <ArtistTabTrigger value="members" icon={Users} label="Members" count={artist.members.length} />
            {/* Most artists share no members with others, so the tab only appears once it has content. */}
            {hasRelated && (
              <ArtistTabTrigger value="related" icon={Network} label="Related" count={relatedArtists.length} />
            )}
          </TabsList>
        </Toolbar>

        {/* Videos Tab */}
        <TabsContent value="videos" className="mt-6">
          <ArtistVideosPage />
        </TabsContent>

        <TabsContent value="music" className="mt-6">
          <ArtistMusicPage />
        </TabsContent>

        <TabsContent value="channels" className="mt-6">
          <ChannelsTab artist={artist} />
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
