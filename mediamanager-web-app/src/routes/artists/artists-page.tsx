import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArtistTabs } from "./components/artist-tabs";
import { DialogArtist } from "./components/dialog-artist";

export function ArtistsPage() {
  return (
    <section className="space-y-6">
      {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
      <h1 className="sr-only">Artists</h1>
      <ArtistTabs
        action={
          <DialogArtist
            trigger={
              <Button size="sm">
                <Plus aria-hidden="true" />
                Add artist
              </Button>
            }
          />
        }
      />
    </section>
  );
}
