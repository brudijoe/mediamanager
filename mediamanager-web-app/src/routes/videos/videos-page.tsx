import { VideoTabs } from "./components/video-tabs";

export function VideosPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Videos</h1>
        <p className="text-muted-foreground">Save and organize YouTube videos</p>
      </div>

      <VideoTabs />
    </section>
  );
}
