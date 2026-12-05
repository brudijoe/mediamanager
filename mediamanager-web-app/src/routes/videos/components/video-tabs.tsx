import { useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toolbar } from "@/components/layout/toolbar";
import { LinkList } from "@/pages/link-list";

type TabValue = "watching" | "to-watch" | "watched";

/**
 * Videos section with tabs for different statuses.
 * Each tab shows videos filtered by status with search capability.
 */
export function VideoTabs({ action }: { action?: ReactNode }) {
  const [selectedTab, setSelectedTab] = useState<TabValue>("watching");

  return (
    <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as TabValue)}>
      <Toolbar action={action}>
        <TabsList aria-label="Video status filters">
          <TabsTrigger value="watching">Watching</TabsTrigger>
          <TabsTrigger value="to-watch">To-Watch</TabsTrigger>
          <TabsTrigger value="watched">Watched</TabsTrigger>
        </TabsList>
      </Toolbar>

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
  );
}
