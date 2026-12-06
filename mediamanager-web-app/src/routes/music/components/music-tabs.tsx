import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toolbar } from "@/components/layout/toolbar";
import { useAlbums } from "@/hooks/useAlbums";
import { AlbumList } from "./album-list";

type TabValue = "listening" | "to-listen";

export function MusicTabs({ action }: { action?: ReactNode }) {
    const [selectedTab, setSelectedTab] = useState<TabValue>("listening");
    const { data: albums = [] } = useAlbums();
    const listeningCount = albums.filter((album) => album.status === "listening").length;
    const toListenCount = albums.filter((album) => album.status === "to-listen").length;

    return (
        <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as TabValue)}>
            <Toolbar action={action}>
                <TabsList aria-label="Music status filters">
                    <TabsTrigger value="listening">
                        Listening <Badge variant="secondary">{listeningCount}</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="to-listen">
                        To-Listen <Badge variant="secondary">{toListenCount}</Badge>
                    </TabsTrigger>
                </TabsList>
            </Toolbar>

            <TabsContent value="listening" className="mt-6">
                <AlbumList status="listening" />
            </TabsContent>

            <TabsContent value="to-listen" className="mt-6">
                <AlbumList status="to-listen" />
            </TabsContent>
        </Tabs>
    );
}
