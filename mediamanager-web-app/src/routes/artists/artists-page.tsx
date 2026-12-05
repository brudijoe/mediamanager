import { ArtistTabs } from "./components/artist-tabs";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useState } from "react";
import { DialogArtist } from "./components/dialog-artist";

export function ArtistsPage() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Artists</h1>
          <p className="text-muted-foreground">Manage and organize your favorite artists</p>
        </div>

        <DialogArtist 
          open={dialogOpen} 
          onOpenChange={setDialogOpen}
          renderTrigger={(props) => (
            <Button {...props} size="sm">
              <Plus aria-hidden="true" />
              Add artist
            </Button>
          )}
        />
      </div>

      <ArtistTabs />
    </section>
  );
}
