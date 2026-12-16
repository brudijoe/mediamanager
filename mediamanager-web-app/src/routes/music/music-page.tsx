import { MusicBoard } from "./components/music-board";

export function MusicPage() {
  return (
    <section className="space-y-6">
      {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
      <h1 className="sr-only">Music</h1>
      <MusicBoard />
    </section>
  );
}
