import { useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Toolbar } from "@/components/layout/toolbar";
import { useLinks } from "@/hooks/useLinks";
import { LinkList } from "@/pages/link-list";

// Watched videos are not listed here: they move to their artist page.
type TabValue = "watching" | "to-watch";

/**
 * Videos section with tabs for different statuses.
 * Each tab shows videos filtered by status with search capability.
 */
export function VideoTabs({ action }: { action?: ReactNode }) {
  const [selectedTab, setSelectedTab] = useState<TabValue>("watching");
  const { data: links = [] } = useLinks();
  const watchingCount = links.filter((link) => link.status === "watching").length;
  const toWatchCount = links.filter((link) => link.status === "to-watch").length;

  return (
    <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as TabValue)}>
      <Toolbar action={action}>
        <TabsList aria-label="Video status filters">
          <TabsTrigger value="watching">
            Watching <Badge variant="secondary">{watchingCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="to-watch">
            To-Watch <Badge variant="secondary">{toWatchCount}</Badge>
          </TabsTrigger>
        </TabsList>
      </Toolbar>

      <TabsContent value="watching" className="mt-6">
        <LinkList filterStatus="watching" />
      </TabsContent>

      <TabsContent value="to-watch" className="mt-6">
        <LinkList filterStatus="to-watch" />
      </TabsContent>
    </Tabs>
  );
}
