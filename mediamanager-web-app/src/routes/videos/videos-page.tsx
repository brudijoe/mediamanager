import { VideoTabs } from "./components/video-tabs";
import { DialogLinkInline } from "./components/dialog-link-inline";

export function VideosPage() {
  return (
    <section className="space-y-6">
      {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
      <h1 className="sr-only">Videos</h1>
      <VideoTabs action={<DialogLinkInline />} />
    </section>
  );
}
