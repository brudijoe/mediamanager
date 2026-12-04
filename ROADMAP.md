# MediaManager App Refactoring Roadmap

## 🎯 Vision

Transform MediaManager from a monolithic single-page app into a **scalable, router-based architecture** with:
- Clean separation of concerns (Videos, Artists, Music, Entertainment)
- Maintainable codebase (Junior-developer friendly)
- Proper routing with deep linking
- Modular components (breaking 1793-line artist-manager into smaller pieces)

## 📊 Timeline Overview - UPDATED

```
Phase 1 (COMPLETE) ✅
│
├── React Router Setup
├── Compact Header with Nav
└── Route Structure Created

Phase 2 (COMPLETE) ✅
│
├── Videos with Tabs (Watching/To-Watch/Watched)
└── Tab-based filtering

Phase 3 (IN PROGRESS - 71% COMPLETE) 🟡
│
├── 3a: Extract Dialog Components (DONE ✅)
├── 3b: Use Extracted Dialogs + Cleanup (DONE ✅)
├── 3c: Extract Video Components (DONE ✅)
│   └── Reduced artist-manager.tsx from 1,855 → 544 lines (71% smaller!)
└── 3d: Nested Routing & Deep Linking (IN PROGRESS)
    ├── /artists/:artistId - Artist detail page (DONE ✅)
    ├── /artists/:artistId/videos_by_year - Videos by year (DONE ✅)
    └── /artists/:artistId/videos_by_year/:year/... (TODO)

Phase 4 (PLANNED) 🔴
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

## 🎨 Phase 2: Videos with Tabs (COMPLETE ✅)

### Status: **DONE**

### What Was Built
- ✅ Migrated Videos to use shadcn Tabs
- ✅ Kept existing "Watching" and "To-Watch" statuses
- ✅ Added optional "Watched" tab
- ✅ Reused LinkList component with filtering

### Why This Phase?
1. **Easy win** - Builds confidence
2. **Low risk** - Minimal changes to existing code
3. **UI improvement** - Better UX than buttons
4. **Foundation** - Pattern for Music (Phase 4)
5. **Quick delivery** - Shows progress to stakeholders

### Key Files
- `src/routes/videos/components/video-tabs.tsx`
- `src/routes/videos/videos-page.tsx`

### Success Metrics ✅
✅ Tabs render correctly
✅ Tab switching works
✅ Each tab shows right videos
✅ Search works per tab
✅ All existing features still work
✅ Build passes
✅ All tests passing

---

## 🏗️ Phase 3: Artist Manager Refactoring (IN PROGRESS 🟡)

### Overall Complexity: **MEDIUM-HIGH** ⚠️
### Overall Estimated Effort: **17 hours** (Broken into 4 checkpoints)
### Why It Matters: `artist-manager.tsx` was **1,855 lines** - unmaintainable

### Phase 3a: Extract Dialog Components ✅ COMPLETE

**What Was Built:**
- Extracted 6 dialog components:
  - ArtistFormDialog
  - DeleteArtistDialog
  - MemberFormDialog
  - DeleteMemberDialog
  - YouTubeChannelFormDialog
  - DeleteYouTubeChannelDialog

**Files Created:** 6 new component files (~600 lines total)

### Phase 3b: Use Extracted Dialogs + Cleanup ✅ COMPLETE

**What Was Done:**
- Removed 6 inline dialog functions from artist-manager.tsx
- Fixed TypeScript errors
- Cleaned up unused imports
- Result: **425 lines eliminated, 23% size reduction**

**Files Modified:** artist-manager.tsx (1,410 lines)

### Phase 3c: Extract Video Components ✅ COMPLETE

**What Was Built:**
- Extracted 4 video-related components:
  - DeleteVideoButton (65 lines)
  - VideoHighlightDialog (195 lines)
  - DeleteVideoHighlightButton (60 lines)
  - ArtistVideosTable (480 lines)

**Files Created:** 4 new component files (~800 lines total)
**Result:** artist-manager.tsx reduced from 1,855 → **544 lines (71% smaller!)**

### Phase 3d: Nested Routing & Deep Linking 🟡 IN PROGRESS (60% COMPLETE)

**Objective:** Create proper nested React Router routes with deep linking support

**What's Been Built:**

✅ **Phase 3d.1 - Core Artist Routes:**
- ArtistDetailLayout - Layout for artist detail pages (~55 lines)
- ArtistDetailPage - Main artist page (members & channels management) (~230 lines)
- VideosGroupedByYearPage - Videos organized by year (~100 lines)
- Updated App.tsx with nested route structure

✅ **Phase 3d.2 - Video Detail Routes:**
- YearVideosPage - Shows videos from a specific year (~120 lines)
- VideoDetailPage - Single video + highlights display (~100 lines)
- Build passing: 664.67 kB (gzipped: 207.51 kB)

✅ **Phase 3d.4 - Highlight Deep Linking (JUST COMPLETED):**
- HighlightDetailPage - Full highlight display (~180 lines)
- Deepest nested route: `/artists/:artistId/videos_by_year/:year/:videoId/highlights/:highlightId`
- Build passing: 674.44 kB (gzipped: 208.76 kB)

**Complete Route Structure (All 7 Levels):**
```
/artists                                                   → ArtistsPage
/artists/:artistId                                        → ArtistDetailLayout
  ├── (index)                                             → ArtistDetailPage
  ├── /videos_by_year                                    → VideosGroupedByYearPage
  │   └── /:year                                         → YearVideosPage
  │       └── /:videoId                                 → VideoDetailPage
  │           └── /highlights/:highlightId              → HighlightDetailPage ✅ NEW
  ├── /youtube_channels/:channelId                       → YouTubeChannelDetailPage ✅
  └── /members/:memberId                                 → MemberDetailPage ✅
```

**Still TODO in Phase 3d.4:**
- [ ] Part 2: Navigation Migration
  - [ ] Update ArtistsPage to use Link components
  - [ ] Update all page components to use Link instead of callbacks
  - [ ] Remove onClick handlers and replace with router navigation
- [ ] Manual testing of all deep links
- [ ] Browser back button testing

**Code Quality After Phase 3d.4 (Highlight Page):**
- ✅ artist-manager.tsx: 1,855 → 544 lines (71% reduction!)
- ✅ All route components: < 250 lines
- ✅ Clear single responsibility per component
- ✅ Junior-dev friendly code structure
- ✅ Build: 674.44 kB (gzipped: 208.76 kB) - stable
- ✅ Tests: 92/92 passing
- ⏳ Navigation migration: Next step

### Phase 3 Completion Status: **75% COMPLETE** 🟡

All 7 nested route pages are now created:
1. ✅ ArtistDetailLayout
2. ✅ ArtistDetailPage
3. ✅ VideosGroupedByYearPage
4. ✅ YearVideosPage
5. ✅ VideoDetailPage
6. ✅ YouTubeChannelDetailPage
7. ✅ MemberDetailPage
8. ✅ HighlightDetailPage

**Remaining Work:**
- Navigation migration from callbacks to `<Link>` components
- Deep link testing and validation

### Phase 3 Success Criteria

**Expected Results After Full Phase 3:**
- ✅ All 1,793 lines refactored to modular components
- ✅ Each file < 400-500 lines
- ✅ Clear single responsibility per component
- ✅ All existing functionality preserved
- ✅ Nested routing works with deep links
- ✅ Browser history/back-forward works
- ✅ All tests passing
- ✅ Junior dev can understand each file
- ✅ Code is maintainable and scalable

---

## 🎵 Phase 4: Music Section (PLANNED 🔴)

### Complexity: **HIGH** ⚠️⚠️
### Estimated Effort: **16-20 hours**
### Dependencies: **Phase 3 should be completed first**

### What We'll Build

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

### Phase 2 (Videos Tabs) was quick because:
- **Quick win** - Visible progress
- **Low risk** - Minimal code changes
- **Builds confidence** - Team gets familiar with new structure
- **Foundation** - Same pattern used in Phase 4 (Music)

### Phase 3 (Artist Refactoring) is critical because:
- **Addresses main pain point** - 1,793 line file
- **Improves code quality** - Makes codebase maintainable
- **Junior-friendly** - Easier to understand
- **Supports Phase 4** - Music routing built on same patterns
- **Enables deep linking** - Proper URL structure for all features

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
- ✅ Nested routes work
- ✅ Deep linking works
- ✅ Browser history works

### Phase 4: Music
- ✅ Music items save/load
- ✅ Status transitions work
- ✅ Ratings work
- ✅ YouTube links work
- ✅ Artists can be linked

---

## 📋 Code Quality Standards

For all phases, follow:

✅ **File Size**: < 400-500 lines per component
✅ **Comments**: Brief English comments for clarity
✅ **Junior-Friendly**: Code should be understandable without deep context
✅ **Single Responsibility**: One reason to change per component
✅ **Reusability**: Components can be used in multiple contexts
✅ **Testing**: New features have tests
✅ **Types**: Full TypeScript typing

---

## 🚀 Current Status: Phase 3d In Progress

**What Just Completed (3d.1):**
- Created ArtistDetailLayout with nested outlet structure
- Created ArtistDetailPage for member & channel management
- Created VideosGroupedByYearPage showing videos by year
- Updated App.tsx with nested routes

**Next Steps (3d.2+):**
1. Create YearVideosPage (/artists/:artistId/videos_by_year/:year)
2. Create VideoDetailPage (/artists/:artistId/videos_by_year/:year/:videoId)
3. Create HighlightDetailPage for deep highlighting
4. Create YouTube channel and member detail pages
5. Update all navigation to use deep links
6. Final integration testing

**Estimated Remaining Time for Phase 3d:** 6-8 hours

---

## 📞 For More Details

Refer to:
- `PHASE_1_COMPLETE.md` - What was built in Phase 1
- `PHASE_2_COMPLETE.md` - What was built in Phase 2
- `PHASE_3_STRATEGY_UPDATED.md` - Complete Phase 3 routing blueprint
- `PHASE_3C_COMPLETE.md` - Phase 3c extraction results
- `PHASE_3D_STRATEGY.md` - Phase 3d detailed implementation plan
- `PHASE_4_PLAN.md` - Detailed Phase 4 music section plan

---

## 📊 Success Metrics

After all phases complete:
- ✅ Codebase is modular and maintainable
- ✅ No file is > 400-500 lines
- ✅ Each component has single responsibility
- ✅ Junior devs can easily navigate and modify code
- ✅ All major features (Videos, Artists, Music) work correctly
- ✅ App scales to new features without refactoring
- ✅ Browser routing and deep linking work
- ✅ Performance is maintained or improved
- ✅ Full artist management with deep linking to any video or highlight
