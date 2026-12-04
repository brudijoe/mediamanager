import { ArtistManager } from "@/pages/artist-manager";

export function ArtistsPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Artists</h1>
        <p className="text-muted-foreground">Manage and organize your favorite artists</p>
      </div>

      {/* Artists content - to be refactored from artist-manager.tsx */}
      <ArtistManager />
    </section>
  );
}
