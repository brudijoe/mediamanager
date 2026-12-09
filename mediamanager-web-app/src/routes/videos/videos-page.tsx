import { VideoTabs } from "./components/video-tabs";
import { DialogLinkInline } from "./components/dialog-link-inline";
import { Link } from "react-router";
import { Tags } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function VideosPage() {
  return (
    <section className="space-y-6">
      {/* The header navigation already shows the page name, so the heading is for screen readers only. */}
      <h1 className="sr-only">Videos</h1>
      <VideoTabs
        action={
          <div className="flex flex-wrap justify-end gap-2">
            {/* A real link (not a button), because it opens another page. */}
            <Link to="/videos/keywords" className={buttonVariants({ size: "sm", variant: "outline" })}>
              <Tags aria-hidden="true" />
              Keywords
            </Link>
            <DialogLinkInline />
          </div>
        }
      />
    </section>
  );
}
