# MediaManager App Refactoring Roadmap

## 🎯 Vision

Transform MediaManager from a monolithic single-page app into a **scalable, router-based architecture** with:
- Clean separation of concerns (Videos, Artists, Music, Entertainment)
- Maintainable codebase (Junior-developer friendly)
- Proper routing with deep linking
- Modular components (breaking 1793-line artist-manager into smaller pieces)

## 📊 Timeline Overview

```
Phase 1 (DONE) ✅
│
├── React Router Setup
├── Compact Header with Nav
└── Route Structure Created

Phase 2 (NEXT) 🟡
│
├── Videos with Tabs (Watching/To-Watch/Watched)
└── Tab-based filtering

Phase 3 (RECOMMENDED) 🟡
│
├── Artist Manager Refactoring
│   └── Break 1793 lines into smaller components
├── Nested Routing (Optional)
│   ├── artists/:id/videos_by_year/:year
│   ├── artists/:id/youtube_channels/:channelId
│   └── artists/:id/members/:memberId
└── Component library stabilizes

Phase 4 (COMPLEX) 🔴
│
├── Music Section
│   ├── To-Listen/Listening/Listened
│   └── YouTube API Integration
├── Releases by Year
├── Song Ratings (1-10)
└── Full Media Management

Phase 5 (FUTURE)
│
└── Entertainment Section + Other Features
```

## ✨ Phase 1: React Router + Header Redesign (COMPLETE ✅)

### Status: **DONE**

### What Was Built
- ✅ Installed `react-router` (v8) with best practices
- ✅ Declarative routing with JSX `<Routes>` and `<Route>`
- ✅ Compact sticky header with main category navigation
- ✅ Proper layout nesting with `<Outlet />`
- ✅ All existing functionality preserved (backward compatible)

### Key Files
- `src/App.tsx` - Routes definition
- `src/components/layout/header.tsx` - New header
- `src/components/layout/root-layout.tsx` - Root layout
- `src/routes/*/` - Page components for each section
- `src/main.tsx` - BrowserRouter provider

### Why We Need Router
> See PHASE_1_COMPLETE.md for detailed explanation

---

## 🎨 Phase 2: Videos with Tabs (RECOMMENDED ✅)

### Complexity: **LOW** ✅
### Estimated Effort: **2-3 hours**

### What We're Building
- Migrate Videos to use shadcn Tabs
- Keep existing "Watching" and "To-Watch" statuses
- Add optional "Watched" tab
- Reuse LinkList component with filtering

### Why This Phase?
1. **Easy win** - Builds confidence
2. **Low risk** - Minimal changes to existing code
3. **UI improvement** - Better UX than buttons
4. **Foundation** - Pattern for Music (Phase 4)
5. **Quick delivery** - Shows progress to stakeholders

### Implementation
```typescript
// src/routes/videos/components/video-tabs.tsx
<Tabs>
  <TabsTrigger>Watching</TabsTrigger>
  <TabsTrigger>To-Watch</TabsTrigger>
  <TabsTrigger>Watched</TabsTrigger>
</Tabs>
// Each tab renders LinkList with status filter
```

### Success Criteria
✅ Tabs render correctly
✅ Tab switching works
✅ Search works per tab
✅ All existing features still work
✅ Build passes
✅ No breaking changes

---

## 🏗️ Phase 3: Artist Manager Refactoring (RECOMMENDED 🟡)

### Complexity: **MEDIUM** ⚠️
### Estimated Effort: **8-12 hours**
### Why It Matters: `artist-manager.tsx` is **1793 lines** - unmaintainable

### What We're Building

**Component Breakdown:**
```
1793 lines (OLD)                           1300 lines (NEW)
│                                          │
├─ Artist CRUD                             ├─ ArtistList (400 lines)
├─ Member CRUD                             ├─ ArtistForm (150 lines)
├─ YouTube Channel CRUD                    ├─ MemberList (180 lines)
├─ Video Management                        ├─ MemberForm (120 lines)
└─ Complex UI State                        ├─ ChannelList (150 lines)
                                           ├─ ChannelForm (100 lines)
                                           └─ Manager Wrapper (200 lines)
```

### Why Break It Down?
1. **Maintainability** - Each file has ONE responsibility
2. **Readability** - Junior devs can understand each piece
3. **Testability** - Easier to test smaller units
4. **Reusability** - Components used across different pages
5. **Performance** - Future code-splitting per component

### Component Structure
```
src/routes/artists/
├── artists-page.tsx                   (Orchestrator)
└── components/
    ├── artist-list.tsx                (~400 lines)
    ├── artist-form.tsx                (~150 lines)
    ├── members/
    │   ├── member-list.tsx
    │   ├── member-form.tsx
    │   └── member-detail.tsx
    └── youtube-channels/
        ├── channel-list.tsx
        ├── channel-form.tsx
        └── channel-detail.tsx
```

### Optional: Nested Routing (Phase 3b)
After component breakdown, optionally add:
```
/artists/:artistId/videos_by_year/:year/video_x
/artists/:artistId/youtube_channels/:channelId
/artists/:artistId/members/:memberId
```

### Success Criteria
✅ All 1793 lines refactored to <400 lines per file
✅ All existing functionality preserved
✅ Each component <400 lines
✅ Clear single responsibility per component
✅ Tests passing
✅ Junior dev can understand each file

---

## 🎵 Phase 4: Music Section (COMPLEX 🔴)

### Complexity: **HIGH** ⚠️⚠️
### Estimated Effort: **16-20 hours**
### Dependencies: **Phase 2 & 3 should be done first**

### What We're Building

**Music Management System:**
1. To-Listen, Listening, Listened statuses (like Videos)
2. Albums/Releases grouped by year
3. Songs with 1-10 ratings
4. YouTube API integration for music videos
5. Artists can have Music associated

### Key Concepts

**Music Item**
```typescript
{
  id: string;
  title: string;
  artist: string;
  status: "to-listen" | "listening" | "listened";
  rating?: 1-10;                    // User rating
  youtubeUrl: string;
  releaseDate: Date;
}
```

**Album/Release**
```typescript
{
  id: string;
  title: string;
  releaseDate: Date;
  releaseType: "album" | "mini_album" | "ep" | "single";
  songs: Song[];                    // With ratings
}
```

### UI Components Needed
- Rating component (1-10 stars)
- Music card (like LinkCard but for music)
- Tabs (To-Listen, Listening, Listened)
- Album detail view
- Releases by year grouping

### YouTube Integration
```
Challenges:
- YouTube Music API is limited
- Solution: Playlist parsing + manual import option

Implementation:
1. User provides Artist channel URL
2. Fetch channel videos
3. Filter for "Official Audio", "Lyric Video", etc.
4. Create Music items automatically
5. User can manually add/edit
```

### Database Changes
New tables needed:
- `music_items` - Individual songs/videos
- `albums` - Album metadata
- `songs` - Song metadata with ratings

### Success Criteria
✅ Music items can be saved/loaded
✅ Status transitions work
✅ Ratings (1-10) work
✅ Albums grouped by year
✅ YouTube integration works
✅ Artists can have music
✅ All tests passing

---

## 🎬 Phase 5: Entertainment Section (FUTURE)

Placeholder for future entertainment content management.

---

## 🏁 Why This Order?

### Phase 1 (Router) is essential because:
- Provides foundation for all other phases
- Enables proper code organization
- Makes deep linking possible
- Scales as app grows

### Phase 2 (Videos Tabs) is recommended because:
- **Quick win** - Visible progress
- **Low risk** - Minimal code changes
- **Builds confidence** - Team gets familiar with new structure
- **Foundation** - Same pattern used in Phase 4 (Music)

### Phase 3 (Artist Refactoring) is recommended because:
- **Addresses main pain point** - 1793 line file
- **Improves code quality** - Makes codebase maintainable
- **Junior-friendly** - Easier to understand
- **Supports Phase 4** - Music routing built on same patterns

### Phase 4 (Music) comes last because:
- **Most complex** - Requires new DB tables + YouTube API
- **Builds on 1-3** - Uses routing patterns + component structure
- **Can be deferred** - Doesn't block other features
- **Highest value** - New major feature for users

---

## 🧪 Testing Strategy

### Phase 1: Router
- ✅ Routes navigate correctly
- ✅ Header shows correct active state
- ✅ All pages render
- ✅ Browser back/forward works

### Phase 2: Videos Tabs
- ✅ Tabs switch correctly
- ✅ Each tab shows right videos
- ✅ Search works per tab
- ✅ Watched status changes reflect in tabs

### Phase 3: Artist Components
- ✅ Each component renders
- ✅ CRUD operations work
- ✅ All existing functionality preserved
- ✅ No regression from before refactoring

### Phase 4: Music
- ✅ Music items save/load
- ✅ Status transitions work
- ✅ Ratings work
- ✅ YouTube links work
- ✅ Artists can be linked

---

## 📋 Code Quality Standards

For all phases, follow:

✅ **File Size**: < 400 lines per component
✅ **Comments**: Brief English comments for clarity
✅ **Junior-Friendly**: Code should be understandable without deep context
✅ **Single Responsibility**: One reason to change per component
✅ **Reusability**: Components can be used in multiple contexts
✅ **Testing**: New features have tests
✅ **Types**: Full TypeScript typing

---

## 🚀 Starting Next Phase (Phase 2)

When ready to start Phase 2 (Videos Tabs):

1. See `PHASE_2_PLAN.md` for detailed implementation guide
2. Main changes:
   - Create `src/routes/videos/components/video-tabs.tsx`
   - Modify LinkList to accept optional `filterStatus` prop
   - Update VideosPage to use new tabs
3. No breaking changes to existing functionality
4. Expected time: 2-3 hours
5. Quick validation with existing tests

---

## 📞 Questions?

Refer to:
- `PHASE_1_COMPLETE.md` - What was built in Phase 1
- `PHASE_2_PLAN.md` - Detailed Phase 2 implementation
- `PHASE_3_PLAN.md` - Detailed Phase 3 refactoring strategy
- `PHASE_4_PLAN.md` - Detailed Phase 4 music section

---

## 📊 Success Metrics

After all phases complete:
- ✅ Codebase is modular and maintainable
- ✅ No file is > 400 lines
- ✅ Each component has single responsibility
- ✅ Junior devs can easily navigate and modify code
- ✅ All major features (Videos, Artists, Music) work correctly
- ✅ App scales to new features without refactoring
- ✅ Browser routing and deep linking work
- ✅ Performance is maintained or improved
