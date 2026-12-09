import { useState } from "react";
import { Search, SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Toolbar } from "@/components/layout/toolbar";
import { useArtists } from "@/hooks/useArtists";
import { ArtistList } from "./artist-list";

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
  const [search, setSearch] = useState("");
  const { data: artists = [], isPending } = useArtists();

  const normalizedSearch = search.trim().toLocaleLowerCase();

  // Counts follow the switch and the search, so each number matches the list
  // behind its tab. This also shows in which tab a searched group is.
  function artistsFor(tab: GenderTab) {
    return artists.filter((artist) => {
      const gender = (artist.gender || "mixed") as GenderTab;
      if (gender !== tab) {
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
      <Toolbar>
        <div className="flex flex-wrap items-center gap-3">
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
          <Field orientation="horizontal" className="w-auto items-center gap-2">
            <Switch
              id="only-disbanded"
              checked={showDisbanded}
              onCheckedChange={setShowDisbanded}
            />
            <FieldLabel htmlFor="only-disbanded" className="font-normal">
              Only disbanded
            </FieldLabel>
          </Field>
        </div>
      </Toolbar>

      <div className="relative mt-3">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Search artists"
          placeholder="Search artists"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="pl-9"
        />
      </div>

      <TabsContent value="female" className="mt-6">
        {tabContent}
      </TabsContent>

      <TabsContent value="male" className="mt-6">
        {tabContent}
      </TabsContent>

      <TabsContent value="mixed" className="mt-6">
        {tabContent}
      </TabsContent>
    </Tabs>
  );
}
