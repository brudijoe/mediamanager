import { useState } from "react";
import { Search, SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toolbar } from "@/components/layout/toolbar";
import { useArtists } from "@/hooks/useArtists";
import { ArtistList } from "./artist-list";
import { ArtistFilters } from "./artist-filters";
import { ARTIST_TYPE_ITEMS, type ArtistType } from "@/lib/artist-type";

type GenderTab = "female" | "male" | "mixed";

function ArtistListSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading artists">
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-20 rounded-xl" />
    </div>
  );
}

export function ArtistTabs() {
  const [selectedTab, setSelectedTab] = useState<GenderTab>("female");
  // Disbanded groups are rarely the focus, so they stay hidden until asked for.
  // When the switch is on, only they are shown, which keeps both lists short.
  const [showDisbanded, setShowDisbanded] = useState(false);
  // All types are on at first; turning one off hides it.
  const [visibleTypes, setVisibleTypes] = useState<ArtistType[]>(ARTIST_TYPE_ITEMS.map((type) => type.value));
  const [search, setSearch] = useState("");
  const { data: artists = [], isPending } = useArtists();

  const normalizedSearch = search.trim().toLocaleLowerCase();

  // Counts follow the filters and the search, so each number matches the list
  // behind its tab. This also shows in which tab a searched group is.
  function artistsFor(tab: GenderTab) {
    return artists.filter((artist) => {
      const gender = (artist.gender || "mixed") as GenderTab;
      if (gender !== tab) {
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
  }

  const filteredArtists = artistsFor(selectedTab);

  // Without this check the list said "No artists in this category yet." while loading.
  let tabContent = <ArtistList artists={filteredArtists} />;
  if (isPending) {
    tabContent = <ArtistListSkeleton />;
  } else if (normalizedSearch && filteredArtists.length === 0) {
    tabContent = <EmptyState icon={SearchX} title="No artists match your search." />;
  }

  return (
    <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as GenderTab)}>
      <Toolbar
        filters={
          <ArtistFilters
            visibleTypes={visibleTypes}
            onVisibleTypesChange={setVisibleTypes}
            showDisbanded={showDisbanded}
            onShowDisbandedChange={setShowDisbanded}
          />
        }
      >
        <TabsList aria-label="Artist gender filters">
          <TabsTrigger value="female">
            Female <Badge variant="secondary">{artistsFor("female").length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="male">
            Male <Badge variant="secondary">{artistsFor("male").length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="mixed">
            Mixed <Badge variant="secondary">{artistsFor("mixed").length}</Badge>
          </TabsTrigger>
        </TabsList>
      </Toolbar>

      {/* Same spacing as the artist detail page: the search sits where the tab content
          starts on every page (mt-6), and the list follows close below it (space-y-3). */}
      <div className="mt-6 space-y-3">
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

        <TabsContent value="female">{tabContent}</TabsContent>
        <TabsContent value="male">{tabContent}</TabsContent>
        <TabsContent value="mixed">{tabContent}</TabsContent>
      </div>
    </Tabs>
  );
}
