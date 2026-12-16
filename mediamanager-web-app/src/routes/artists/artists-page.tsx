import { ArtistBrowser } from "./components/artist-browser";

// No "Add artist" action on purpose: new artists are imported from kprofiles profiles
// through the backend (POST /artists), which brings members and aliases along.
export function ArtistsPage() {
  return (
    <section className="space-y-6">
      {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
      <h1 className="sr-only">Artists</h1>
      <ArtistBrowser />
    </section>
  );
}
