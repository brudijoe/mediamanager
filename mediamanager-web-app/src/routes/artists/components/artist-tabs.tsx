import { useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Toolbar } from "@/components/layout/toolbar";
import { useArtists } from "@/hooks/useArtists";
import { ArtistList } from "./artist-list";

type GenderTab = "female" | "male" | "mixed";

export function ArtistTabs({ action }: { action?: ReactNode }) {
  const [selectedTab, setSelectedTab] = useState<GenderTab>("female");
  // Disbanded groups are rarely the focus, so they stay hidden until asked for.
  // When the switch is on, only they are shown, which keeps both lists short.
  const [showDisbanded, setShowDisbanded] = useState(false);
  const { data: artists = [] } = useArtists();

  // Counts follow the switch, so each number matches the list behind its tab.
  function artistsFor(tab: GenderTab) {
    return artists.filter((artist) => {
      const gender = (artist.gender || "mixed") as GenderTab;
      if (gender !== tab) {
        return false;
      }
      const isDisbanded = artist.status === "disbanded";
      return isDisbanded === showDisbanded;
    });
  }

  const filteredArtists = artistsFor(selectedTab);

  return (
    <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as GenderTab)}>
      <Toolbar action={action}>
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
