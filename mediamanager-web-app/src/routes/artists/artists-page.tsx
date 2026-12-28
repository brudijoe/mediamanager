import { ArtistBrowser } from "./components/artist-browser";

// "Add artist" only adds artists for their music (ADR 0043). Full artists are imported from kprofiles
// profiles through the backend (POST /artists), which brings members and aliases along.
export function ArtistsPage() {
  return (
    <section className="space-y-3">
      <ArtistBrowser />
    </section>
  );
}
