# Phase 4: Music Section - PLAN

## Ziele

Erstelle eine neue "Music" Sektion mit:
1. To-Listen, Listening, Listened Statuses (wie Videos: watching, to-watch)
2. YouTube API Integration für Musik-Videos/Playlisten
3. Artists können Music zugeordnet bekommen
4. Releases nach Jahr gruppieren
5. Songs mit Ratings (1-10)

## Struktur nach Phase 4

```
/music/
├── music-page.tsx                      (Haupt-Page mit Tabs)
└── components/
    ├── music-tabs.tsx                  (Tab-Navigation)
    ├── to-listen-tab.tsx               (To-Listen content)
    ├── listening-tab.tsx               (Listening content)
    └── listened-tab.tsx                (Listened content)

/artists/:artistId/music/
├── music-page.tsx                      (Artist's music)
└── components/
    ├── releases-by-year.tsx            (Grouped by year)
    └── album-detail/
        ├── album-info.tsx
        └── song-list.tsx               (Mit Ratings)
```

## Status-Konzept (wie bei Videos)

### Für einzelne Musik-Items:
- **To-Listen**: Musik auf der Watchlist
- **Listening**: Gerade dabei hören
- **Listened**: Vollständig gehört

### Für Albums/Releases:
- **Upcoming**: Zukünftige Releases
- **Available**: Verfügbar zum Hören
- **Archived**: Alte Releases

## YouTube API Integration

### Was wir fetchen können:
1. **Artist Channels** - `https://www.youtube.com/@artistname`
2. **Playlists** - Offizieller Kanal mit Release-Playlisten
3. **Videos** - Musik-Videos, Official Audio, etc.

### Beispiel-Struktur:

```typescript
interface MusicItem {
  id: string;
  title: string;
  artist: string;
  url: string;                    // YouTube URL
  releaseDate: string;
  status: "to-listen" | "listening" | "listened";
  
  // YouTube-Daten
  youtubeVideoId: string;
  channelName: string;
  duration: number;               // Sekunden
  
  // User-Daten
  rating?: number;                // 1-10
  notes?: string;
  addedAt: Date;
}

interface Album {
  id: string;
  title: string;
  artist: string;
  releaseDate: string;
  releaseType: "album" | "mini_album" | "ep" | "single";
  
  songs: Song[];
}

interface Song {
  id: string;
  title: string;
  trackNumber: number;
  duration: number;
  
  rating?: number;                // 1-10 (User-Rating)
  status: "to-listen" | "listening" | "listened";
}
```

## Backend DB Changes Notwendig

Neue Tabellen für Phase 4:

```sql
CREATE TABLE music_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id TEXT,                -- Link zu artist
  youtube_url TEXT,
  status TEXT,                   -- to-listen, listening, listened
  rating INTEGER,                -- 1-10
  created_at TIMESTAMP,
  FOREIGN KEY (artist_id) REFERENCES artists(id)
);

CREATE TABLE albums (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id TEXT,                -- Link zu artist
  release_date DATE,
  release_type TEXT,             -- album, mini_album, ep, single
  FOREIGN KEY (artist_id) REFERENCES artists(id)
);

CREATE TABLE songs (
  id TEXT PRIMARY KEY,
  album_id TEXT,
  title TEXT NOT NULL,
  track_number INTEGER,
  duration INTEGER,
  rating INTEGER,                -- 1-10
  status TEXT,                   -- to-listen, listening, listened
  FOREIGN KEY (album_id) REFERENCES albums(id)
);
```

## UI Components (Phase 4)

### 1. Music Tabs (wie Videos)
```typescript
// src/routes/music/components/music-tabs.tsx
<Tabs>
  <TabsTrigger value="to-listen">To-Listen</TabsTrigger>
  <TabsTrigger value="listening">Listening</TabsTrigger>
  <TabsTrigger value="listened">Listened</TabsTrigger>
</Tabs>
```

### 2. Music Item Card
```typescript
// src/routes/music/components/music-card.tsx
// - Shows song/album thumbnail (YouTube)
// - Title, artist
// - Status indicator
// - Rating (1-10 stars)
// - Play button (opens YouTube)
```

### 3. Rating Component (1-10)
```typescript
// src/components/ui/rating.tsx (NEW)
// Star rating component for songs
// User can click to set 1-10 rating
```

### 4. Releases by Year
```typescript
// src/routes/artists/[artistId]/releases-by-year.tsx
// Shows albums/releases grouped by year
// Clicking album shows songs with ratings
```

### 5. Album Detail
```typescript
// src/routes/artists/[artistId]/album-detail.tsx
// Shows:
// - Album art (YouTube thumbnail)
// - Song list with ratings
// - Play buttons für jedes Song
// - Overall album stats
```

## Route Structure (Full)

```
/music
├── (index) = Alle Music Items mit Tabs
└── /music/artists
    └── /music/artists/:artistId/releases
        ├── by-year/:year
        └── /album/:albumId
            └── /song/:songId
```

## Example: Song mit Rating

```
Album: "Perfect World" (2024)
├── Song 1: "Opening" ⭐⭐⭐⭐⭐ (5/10)
├── Song 2: "Title Track" ⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐ (10/10)
├── Song 3: "Interlude" ⭐⭐⭐ (3/10)
└── Song 4: "Outro" ⭐⭐⭐⭐⭐⭐⭐⭐ (8/10)
```

## Implementation Steps

1. Backend: Add music_items, albums, songs Tabellen
2. Backend: Create API endpoints für music CRUD
3. Frontend: Create Rating component (1-10)
4. Frontend: Create MusicCard component
5. Frontend: Create Music Tabs page
6. Frontend: Create Album detail page
7. Frontend: Create Releases by Year page
8. Integration: Connect YouTube API for music
9. Testing: All music features

## YouTube API für Music

### Workaround: Manuell oder Halbautomatisch

Da YouTube Music API begrenzt ist:
1. **Manueller Import**: User kann Album/Release URL eingeben
2. **YouTube Playlist-Scraping**: Automatisch Songs aus Playlist fetchen
3. **Channel Parsing**: Wenn Artist Channel Link, Songs herausfiltern

```typescript
// youtube-api Integration für Music
async function fetchArtistMusicVideos(channelUrl: string) {
  // 1. Fetch channel videos
  // 2. Filter für "Official Audio", "Lyric Video", etc.
  // 3. Return als Song Items
}
```

## Complexity: HIGH ⚠️⚠️

- Neue Backend-Tabellen
- YouTube-Integration
- UI Components (Rating, Card, etc.)
- Complex filtering/grouping logic
- Testing erforderlich

## Implementation Timeline

- Phase 1: ✅ DONE (Router)
- Phase 2: 🟡 RECOMMENDED (Videos Tabs - Easy)
- Phase 3: 🟡 RECOMMENDED (Artist Refactoring)
- Phase 4: 🔴 COMPLEX (Music - Start nach Phase 3)

## Related Decisions für Phase 4

1. **Rating System**: Inline oder Popup? → Inline 1-10 stars
2. **Album vs Song focus**: Beides unterstützen
3. **YouTube Integration**: Automatisch oder Manual? → Manual mit Auto-Helper
4. **Status Model**: Gleich wie Videos (to-listen, listening, listened)
5. **Search/Filter**: Nach Artist, Album, Status, Rating

## Success Criteria Phase 4

✅ Kann Music Items speichern/laden
✅ Status-Wechsel funktioniert
✅ Ratings (1-10) funktionieren
✅ Albums nach Jahr gruppiert
✅ YouTube-Verknüpfung funktioniert
✅ Artists können Music zugeordnet werden
✅ Alle Tests passing
