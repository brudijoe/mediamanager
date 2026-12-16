import { useState } from "react";
import { Search, SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toolbar } from "@/components/layout/toolbar";
import { useArtists } from "@/hooks/useArtists";
import { ARTIST_GENDER_ITEMS, type ArtistGender } from "@/lib/artist-gender";
import { ARTIST_TYPE_ITEMS, type ArtistType } from "@/lib/artist-type";
import { ArtistList } from "./artist-list";
import { ArtistFilters } from "./artist-filters";

function ArtistListSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading artists">
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-20 rounded-xl" />
    </div>
  );
}

/** All artists in one list, narrowed down by the search and the "Filters" menu. */
export function ArtistBrowser() {
  // All genders and types are on at first; turning one off hides it.
  const [visibleGenders, setVisibleGenders] = useState<ArtistGender[]>(ARTIST_GENDER_ITEMS.map((gender) => gender.value));
  const [visibleTypes, setVisibleTypes] = useState<ArtistType[]>(ARTIST_TYPE_ITEMS.map((type) => type.value));
  // Disbanded groups are rarely the focus, so they stay hidden until asked for.
  // When the filter is on, only they are shown, which keeps both lists short.
  const [showDisbanded, setShowDisbanded] = useState(false);
  const [search, setSearch] = useState("");
  const { data: artists = [], isPending } = useArtists();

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
    return artist.name.toLocaleLowerCase().includes(normalizedSearch);
  });

  // Without the loading check the list said "No artists yet" while loading.
  let content = <ArtistList artists={filteredArtists} />;
  if (isPending) {
    content = <ArtistListSkeleton />;
  } else if (filteredArtists.length === 0 && normalizedSearch) {
    content = <EmptyState icon={SearchX} title="No artists match your search." />;
  } else if (filteredArtists.length === 0 && artists.length > 0) {
    content = <EmptyState icon={SearchX} title="No artists match the filters." />;
  }

  return (
    <div className="space-y-6">
      <Toolbar
        filters={
          <ArtistFilters
            visibleGenders={visibleGenders}
            onVisibleGendersChange={setVisibleGenders}
            visibleTypes={visibleTypes}
            onVisibleTypesChange={setVisibleTypes}
            showDisbanded={showDisbanded}
            onShowDisbandedChange={setShowDisbanded}
          />
        }
      >
        {/* flex-1 lets the search take the room next to "Filters", also on a 320px phone. */}
        <div className="min-w-0 flex-1">
          <InputGroup>
            <InputGroupInput
              type="search"
              aria-label="Search artists"
              placeholder="Search artists"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
          </InputGroup>
        </div>
      </Toolbar>

      {content}
    </div>
  );
}
