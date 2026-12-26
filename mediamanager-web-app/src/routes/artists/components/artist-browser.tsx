import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { SectionCardGridSkeleton } from "@/components/common/section-card";
import { Toolbar } from "@/components/layout/toolbar";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { useAlbums } from "@/hooks/useAlbums";
import { useArtists } from "@/hooks/useArtists";
import { useVideos } from "@/hooks/useVideos";
import { AddArtistDialog } from "./add-artist-dialog";
import { ArtistList } from "./artist-list";
import { ArtistFilters } from "./artist-filters";
import { useArtistFilterParams } from "./artist-filter-params";
import { useSearchParam } from "./search-param";

/** All artists in one list, narrowed down by the search and the "Filters" menu. */
export function ArtistBrowser() {
  // All genders and types are on at first; turning one off hides it. Disbanded groups are rarely
  // the focus, so they stay hidden until asked for; then only they are shown, which keeps both lists short.
  const {
    visibleGenders,
    visibleTypes,
    showDisbanded,
    showMusicOnly,
    setVisibleGenders,
    setVisibleTypes,
    setShowDisbanded,
    setShowMusicOnly,
  } = useArtistFilterParams();
  const { search, setSearch } = useSearchParam();
  const { data: artists = [], isPending: artistsPending } = useArtists();
  const { isPending: videosPending } = useVideos();
  const { isPending: albumsPending } = useAlbums();

  const normalizedSearch = search.trim().toLocaleLowerCase();

  const filteredArtists = artists.filter((artist) => {
    const gender = artist.gender || "mixed";
    if (!visibleGenders.includes(gender)) {
      return false;
    }
    if (!visibleTypes.includes(artist.type)) {
      return false;
    }
    const isDisbanded = artist.status === "disbanded";
    if (isDisbanded !== showDisbanded) {
      return false;
    }
    if (showMusicOnly && !artist.isMusicOnly) {
      return false;
    }
    return artist.name.toLocaleLowerCase().includes(normalizedSearch);
  });

  let content = <ArtistList artists={filteredArtists} />;
  // Also waits for the videos and albums: the cards are sorted by their number of videos and would jump.
  if (artistsPending || videosPending || albumsPending) {
    content = <SectionCardGridSkeleton label="Loading artists" />;
  } else if (filteredArtists.length === 0 && normalizedSearch) {
    content = <EmptyState icon={SearchX} title="No artists match your search and filters" />;
  } else if (filteredArtists.length === 0 && artists.length > 0) {
    content = <EmptyState icon={SearchX} title="No artists match the filters" />;
  }

  return (
    <div className="space-y-3">
      <Toolbar
        action={<AddArtistDialog />}
        filters={
          <ArtistFilters
            visibleGenders={visibleGenders}
            onVisibleGendersChange={setVisibleGenders}
            visibleTypes={visibleTypes}
            onVisibleTypesChange={setVisibleTypes}
            showDisbanded={showDisbanded}
            onShowDisbandedChange={setShowDisbanded}
            showMusicOnly={showMusicOnly}
            onShowMusicOnlyChange={setShowMusicOnly}
          />
        }
      >
        <ToolbarSearch label="Search artists" value={search} onChange={setSearch} />
      </Toolbar>

      {content}
    </div>
  );
}
