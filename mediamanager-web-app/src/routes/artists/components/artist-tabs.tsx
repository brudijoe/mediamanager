import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useArtists } from "@/hooks/useArtists";
import { ArtistList } from "./artist-list";

type GenderTab = "female" | "male" | "mixed";

export function ArtistTabs() {
  const [selectedTab, setSelectedTab] = useState<GenderTab>("female");
  const { data: artists = [] } = useArtists();

  const filteredArtists = artists.filter((artist) => {
    const gender = (artist.gender || "mixed") as GenderTab;
    return gender === selectedTab;
  });

  return (
    <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as GenderTab)}>
      <TabsList aria-label="Artist gender filters">
        <TabsTrigger value="female">Female</TabsTrigger>
        <TabsTrigger value="male">Male</TabsTrigger>
        <TabsTrigger value="mixed">Mixed</TabsTrigger>
      </TabsList>

      <TabsContent value="female" className="mt-6">
        <ArtistList artists={filteredArtists} />
      </TabsContent>

      <TabsContent value="male" className="mt-6">
        <ArtistList artists={filteredArtists} />
      </TabsContent>

      <TabsContent value="mixed" className="mt-6">
        <ArtistList artists={filteredArtists} />
      </TabsContent>
    </Tabs>
  );
}
