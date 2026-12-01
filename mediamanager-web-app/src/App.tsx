import { LinkList } from "./pages/link-list"
import { Video } from "lucide-react"
import { DialogLink } from "./pages/dialog-link"
import { SystemStatus } from "@/components/system-status"
import { ArtistManager } from "@/pages/artist-manager"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

function App() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 pt-8 pb-24 sm:px-6 sm:pt-12">
        <header className="space-y-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
              <Video
                className="size-4"
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <div className="text-lg font-semibold tracking-tight">
                  Mediamanager
                </div>
                <SystemStatus />
              </div>
            </div>
          </div>

          <p className="text-sm text-muted-foreground sm:text-base">
            Save YouTube videos, organize them by artist, and mark collaborations.
          </p>
        </header>

        <Tabs defaultValue="videos" className="gap-6">
          <TabsList aria-label="Media sections">
            <TabsTrigger value="videos">Videos</TabsTrigger>
            <TabsTrigger value="artists">Artists</TabsTrigger>
          </TabsList>
          <TabsContent value="videos">
            <LinkList />
          </TabsContent>
          <TabsContent value="artists">
            <ArtistManager />
          </TabsContent>
        </Tabs>
        <DialogLink />
      </main>
    </div>
  )
}

export default App
