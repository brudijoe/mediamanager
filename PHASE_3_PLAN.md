# Phase 3: Artist Manager Refactoring - PLAN

## Problem
`artist-manager.tsx` hat 1793 Zeilen - nicht wartbar, für Junior-Entwickler unlesbar.

## Lösung: Component Breakdown + Routing

### Zielstruktur
```
/artists/
├── artists-page.tsx                    (Haupt-Page)
├── components/
│   ├── artist-list.tsx                 (Table mit allen Artists)
│   ├── artist-form.tsx                 (Create/Edit Artist)
│   ├── members/
│   │   ├── member-list.tsx
│   │   ├── member-form.tsx
│   │   └── member-detail.tsx
│   ├── youtube-channels/
│   │   ├── channel-list.tsx
│   │   ├── channel-form.tsx
│   │   └── channel-detail.tsx
│   └── videos/
│       └── videos-by-year.tsx          (Routing zu: /videos_by_year/YYYY)
└── [artistId]/
    ├── layout.tsx                      (Artist detail layout)
    ├── videos_by_year/
    │   └── [year]/
    │       ├── page.tsx
    │       └── [videoId]/
    │           └── page.tsx
    ├── youtube_channels/
    │   ├── page.tsx
    │   └── [channelId]/
    │       └── page.tsx
    └── members/
        ├── page.tsx
        └── [memberId]/
            └── page.tsx
```

## Phase 3a: Component Breakdown (Ohne Routing)

### Step 1: Extrahiere ArtistList Component
```typescript
// src/routes/artists/components/artist-list.tsx
// Nur die Tabelle mit Artists anzeigen
// Props: artists, onEdit, onDelete, onCreate
```

**Größe**: ~400 Zeilen (von 1793)

### Step 2: Extrahiere ArtistForm Component
```typescript
// src/routes/artists/components/artist-form.tsx
// Create/Edit Dialog
// Props: artist?, onSave, onCancel
```

**Größe**: ~150 Zeilen

### Step 3: Extrahiere MemberManager Components
```typescript
// src/routes/artists/components/members/member-list.tsx
// src/routes/artists/components/members/member-form.tsx
// src/routes/artists/components/members/member-detail.tsx
```

**Größe**: ~300 Zeilen (von 1793)

### Step 4: Extrahiere YouTubeChannelManager Components
```typescript
// src/routes/artists/components/youtube-channels/channel-list.tsx
// src/routes/artists/components/youtube-channels/channel-form.tsx
// src/routes/artists/components/youtube-channels/channel-detail.tsx
```

**Größe**: ~250 Zeilen (von 1793)

### Step 5: Create ArtistManager Wrapper
```typescript
// src/routes/artists/artist-manager.tsx (refactored)
// Orchestriere alle Components
// Manage States mit Tabs/Collapsibles
```

**Result**: Ersetzt 1793 Zeilen alte artist-manager.tsx

## Phase 3b: Nested Routing (Später)

Nach Phase 3a können wir optional zu vollständigem nested routing gehen:

### Route 1: Videos by Year
```
/artists/:artistId/videos_by_year/:year/video_x

// Komponenten:
VideosByYear.tsx       - Shows videos grouped by year
VideoDetail.tsx        - Shows individual video metadata
```

### Route 2: YouTube Channels
```
/artists/:artistId/youtube_channels/:channelId

// Komponenten:
ChannelList.tsx        - All channels for artist
ChannelDetail.tsx      - Channel info + videos
```

### Route 3: Members
```
/artists/:artistId/members/:memberId

// Komponenten:
MemberList.tsx         - All members for artist
MemberDetail.tsx       - Member profile + videos
```

## Component Size Guidelines

Nach Phase 3, jede Komponente sollte:
- ✅ < 400 Zeilen sein
- ✅ Single responsibility
- ✅ Verständlich für Junior-Entwickler
- ✅ Mit kurzen englischen Kommentaren
- ✅ Wiederverwendbar

## Code Style Example (Phase 3)

```typescript
// src/routes/artists/components/artist-list.tsx
import { useMemo, useState } from "react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { useDeleteArtist, useUpdateArtist } from "@/hooks/useArtists";
// ... other imports

interface ArtistListProps {
  artists: ArtistWithMembersDto[];
  onEdit: (artist: ArtistWithMembersDto) => void;
  onDelete: (artistId: string) => void;
  onCreate: () => void;
}

/**
 * Displays a table of all artists with sorting and filtering.
 * Handles edit/delete actions for each artist.
 */
export function ArtistList({ artists, onEdit, onDelete, onCreate }: ArtistListProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  
  // Sortiere artists basierend auf sorting state
  const sortedArtists = useMemo(() => {
    // ... sorting logic
  }, [artists, sorting]);

  return (
    <Card>
      <Table>
        {/* ... table content ... */}
      </Table>
    </Card>
  );
}
```

## Breaking Down 1793 Lines

| Component | Lines | Responsibility |
|-----------|-------|-----------------|
| artist-list | 400 | Display artists table with CRUD buttons |
| artist-form | 150 | Create/Edit artist modal |
| member-list | 180 | Display members table with CRUD |
| member-form | 120 | Create/Edit member modal |
| channel-list | 150 | Display YouTube channels |
| channel-form | 100 | Create/Edit channel modal |
| artist-manager (wrapper) | 200 | Orchestrate all, manage tabs/state |
| **TOTAL** | **1300** | ✅ Reduziert von 1793 |

## Why This Approach?

1. **Maintainability**: Each component has ONE job
2. **Testability**: Easier to test smaller components
3. **Readability**: Junior devs can understand each file
4. **Reusability**: Components can be used in other contexts
5. **Scalability**: Easier to add new features
6. **Performance**: Can code-split later with lazy()

## Implementation Priority

1. ✅ Phase 1: Router Setup (DONE)
2. ⏳ Phase 2: Videos Tabs (NEXT - Easy)
3. ⏳ Phase 3a: Component Breakdown (Recommended next)
4. ⏳ Phase 3b: Nested Routing (Optional - builds on 3a)
5. ⏳ Phase 4: Music Section

## Complexity: MEDIUM ⚠️
- Requires careful refactoring
- Need to preserve all existing functionality
- Tests will help validate correctness
- Incremental approach recommended
