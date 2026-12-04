import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LinkList } from "@/pages/link-list";
import { DialogLink } from "@/pages/dialog-link";

type TabValue = "watching" | "to-watch" | "watched";

/**
 * Videos section with tabs for different statuses.
 * Each tab shows videos filtered by status with search capability.
 */
export function VideoTabs() {
  const [selectedTab, setSelectedTab] = useState<TabValue>("watching");

  return (
    <div className="space-y-6">
      <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as TabValue)}>
        <TabsList aria-label="Video status filters">
          <TabsTrigger value="watching">Watching</TabsTrigger>
          <TabsTrigger value="to-watch">To-Watch</TabsTrigger>
          <TabsTrigger value="watched">Watched</TabsTrigger>
        </TabsList>

        <TabsContent value="watching" className="mt-6">
          <LinkList filterStatus="watching" />
        </TabsContent>

        <TabsContent value="to-watch" className="mt-6">
          <LinkList filterStatus="to-watch" />
        </TabsContent>

        <TabsContent value="watched" className="mt-6">
          <LinkList filterStatus="watched" />
        </TabsContent>
      </Tabs>

      {/* Dialog for adding new videos - appears at all tabs level */}
      <DialogLink />
    </div>
  );
}
