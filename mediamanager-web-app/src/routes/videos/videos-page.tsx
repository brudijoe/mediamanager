import { VideoBoard } from "./components/video-board";

export function VideosPage() {
  return (
    <section className="space-y-3">
      {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
      <h1 className="sr-only">Videos</h1>
      <VideoBoard />
    </section>
  );
}
