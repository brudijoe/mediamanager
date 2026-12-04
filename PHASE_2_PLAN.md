# Phase 2: Videos Tabs Implementation - PLAN

## Ziele
- [ ] Migrar `LinkList` Komponente zu Tabs-basiertem Layout
- [ ] "Watching" und "To-Watch" als shadcn Tabs implementieren
- [ ] "Watched" Kategorie behalten
- [ ] Bestehende Filterlogik beibehalten

## Struktur nach Phase 2

```
/videos
├── videos-page.tsx               (Haupt-Page mit Tabs)
└── components/
    ├── video-tabs.tsx            (Tab-Navigation)
    ├── watching-tab.tsx          (Watching content)
    └── to-watch-tab.tsx          (To-Watch content)
```

## Changes zu LinkList

Die aktuelle `LinkList` Komponente hat folgende Struktur:
1. Search input
2. Status filtering (watching, to-watch)
3. Grid von Video-Cards

Nach Phase 2:
1. Search input (oberhalb Tabs)
2. Tabs: "Watching" | "To-Watch" | "Watched"
3. Grid von Video-Cards pro Tab

## Code Example (Phase 2)

```typescript
// src/routes/videos/videos-page.tsx
import { VideosWithTabs } from "./components/video-tabs";

export function VideosPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Videos</h1>
        <p className="text-muted-foreground">Save and organize YouTube videos</p>
      </div>
      
      <VideosWithTabs />
    </section>
  );
}
```

```typescript
// src/routes/videos/components/video-tabs.tsx
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LinkList } from "@/pages/link-list";

export function VideosWithTabs() {
  const [selectedTab, setSelectedTab] = useState("watching");

  return (
    <Tabs value={selectedTab} onValueChange={setSelectedTab}>
      <TabsList>
        <TabsTrigger value="watching">Watching</TabsTrigger>
        <TabsTrigger value="to-watch">To-Watch</TabsTrigger>
        <TabsTrigger value="watched">Watched</TabsTrigger>
      </TabsList>
      
      <TabsContent value="watching">
        <LinkList filterStatus="watching" />
      </TabsContent>
      <TabsContent value="to-watch">
        <LinkList filterStatus="to-watch" />
      </TabsContent>
      <TabsContent value="watched">
        <LinkList filterStatus="watched" />
      </TabsContent>
    </Tabs>
  );
}
```

## Änderungen an LinkList notwendig

Die `LinkList` Komponente muss angepasst werden:
- Optional prop `filterStatus?: string` hinzufügen
- Wenn `filterStatus` gesetzt, nur diese Videos anzeigen
- Search weiterhin funktioniert

## Implementation Steps

1. Erstelle `src/routes/videos/components/video-tabs.tsx`
2. Modifiziere `LinkList` um `filterStatus` prop zu unterstützen
3. Update `VideosPage` um neue `VideosWithTabs` zu verwenden
4. Teste Navigation zwischen Tabs
5. Teste Search-Funktion mit Tabs
6. Teste Dialoge und alle Funktionen

## Testing Checklist

- [ ] Tab-Navigation funktioniert
- [ ] Switching zwischen Tabs zeigt korrekte Videos
- [ ] Search funktioniert pro Tab
- [ ] Add Video Dialog funktioniert
- [ ] Video-Detailanzeige funktioniert
- [ ] Watched-Status-Änderung aktualisiert Tab-Inhalt
- [ ] Browser-Navigation (back/forward) funktioniert mit Tabs

## Komplexität: NIEDRIG ✅
- Nur UI-Umstrukturierung
- Keine neuen API-Calls notwendig
- Bestehende Komponenten werden wiederverwendet
