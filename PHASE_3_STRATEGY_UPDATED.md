# Phase 3: Refactoring Strategy (UPDATED) - Artist Manager with Deep Routing

## 🎯 Goal
Refactor artist-manager.tsx (1793 lines) into smaller, maintainable components WITH proper nested routing structure.

## ⚡ UPDATED Strategy: Nested Routing Focus

### Why Deep Routing is Essential
Currently everything is in one monolithic file. With proper routing:
- ✅ Each route can have its own page component
- ✅ Deep linking works (share `/artists/123/videos_by_year/2026/456/highlights/789`)
- ✅ Browser history/navigation works naturally
- ✅ Code can be lazy-loaded per route
- ✅ Junior devs understand URL = code location

### Complete Routing Structure

```
/artists
├── (list view - all artists as cards)
│
└── :artistId/                              [Artist detail page]
    ├── (default - shows member/channel management)
    │
    ├── videos_by_year/                     [Videos grouped by year]
    │   └── :year/                          [Videos in that year]
    │       └── :videoId/                   [Individual video detail]
    │           ├── (default - shows video info)
    │           └── highlights/             [Highlights for this video]
    │               └── :highlightId/       [Individual highlight detail]
    │
    ├── youtube_channels/                   [All channels for artist]
    │   └── :channelId/                     [Individual channel detail]
    │
    └── members/                            [All members for artist]
        └── :memberId/                      [Individual member detail]
```

### URL Examples

```
/artists                                     → List all artists
/artists/123                                 → Edit artist #123, manage members/channels
/artists/123/videos_by_year                 → Videos by year view
/artists/123/videos_by_year/2026            → Videos from 2026
/artists/123/videos_by_year/2026/456        → Video #456 from 2026
/artists/123/videos_by_year/2026/456/highlights
                                             → Highlights for video #456
/artists/123/videos_by_year/2026/456/highlights/789
                                             → Highlight #789 details
/artists/123/youtube_channels               → All channels
/artists/123/youtube_channels/abc           → Channel #abc details
/artists/123/members                        → All members
/artists/123/members/789                    → Member #789 profile
```

---

## Implementation Strategy: THREE Phases

### Phase 3a: Extract Dialog Components (DONE ✅)
✅ ArtistFormDialog
✅ DeleteArtistDialog  
✅ MemberFormDialog
✅ DeleteMemberDialog
✅ YouTubeChannelFormDialog
✅ DeleteYouTubeChannelDialog

**Status**: 6/6 Components extracted and imported

### Phase 3b: Update artist-manager.tsx Imports (IN PROGRESS)
- [ ] Remove old function definitions from artist-manager.tsx (now using imports)
- [ ] Ensure all functionality still works
- [ ] Run tests - verify nothing broke

### Phase 3c: Extract Table/Display Components (NEXT)
- [ ] ArtistVideosTable → separate component
- [ ] VideoHighlightDialog → separate component
- [ ] Delete buttons → separate components
- [ ] Create ArtistList component
- [ ] Create ChannelsList component
- [ ] Create MembersList component

**Expected size**: 200-400 lines each

### Phase 3d: Create Route Structure (COMPLEX)
```
src/routes/artists/
├── artists-page.tsx                        (List view - shows cards)
├── components/
│   ├── artist-manager.tsx                  (Refactored - orchestration)
│   ├── artist/
│   │   ├── artist-form-dialog.tsx          ✅ DONE
│   │   ├── delete-artist-dialog.tsx        ✅ DONE
│   │   └── artist-detail.tsx               (TODO - new, for :artistId page)
│   ├── member/
│   │   ├── member-form-dialog.tsx          ✅ DONE
│   │   ├── delete-member-dialog.tsx        ✅ DONE
│   │   ├── member-list.tsx                 (TODO)
│   │   └── member-detail.tsx               (TODO - for :memberId page)
│   ├── youtube-channel/
│   │   ├── channel-form-dialog.tsx         ✅ DONE
│   │   ├── delete-channel-dialog.tsx       ✅ DONE
│   │   ├── channel-list.tsx                (TODO)
│   │   └── channel-detail.tsx              (TODO - for :channelId page)
│   └── videos/
│       ├── artist-videos-table.tsx         (TODO)
│       ├── video-highlight-dialog.tsx      (TODO)
│       ├── videos-by-year.tsx              (TODO - for /videos_by_year page)
│       ├── year-videos.tsx                 (TODO - for /videos_by_year/:year page)
│       ├── video-detail.tsx                (TODO - for /videos_by_year/:year/:videoId)
│       └── highlight-detail.tsx            (TODO - for /.../:videoId/highlights/:highlightId)
│
└── [artistId]/
    ├── layout.tsx                          (Shared layout for artist detail pages)
    ├── page.tsx                            (Main artist detail - members/channels mgmt)
    ├── videos_by_year/
    │   ├── layout.tsx
    │   ├── page.tsx                        (Year list view)
    │   └── [year]/
    │       ├── page.tsx                    (Videos in year)
    │       └── [videoId]/
    │           ├── page.tsx                (Video detail)
    │           └── highlights/
    │               └── [highlightId]/
    │                   └── page.tsx        (Highlight detail)
    ├── youtube_channels/
    │   ├── page.tsx                        (Channels list)
    │   └── [channelId]/
    │       └── page.tsx                    (Channel detail)
    └── members/
        ├── page.tsx                        (Members list)
        └── [memberId]/
            └── page.tsx                    (Member detail)
```

---

## Implementation Timeline

### Checkpoint 1: Dialogs ✅ DONE
- [x] Extract all 6 dialog components
- [x] Update imports in artist-manager.tsx

### Checkpoint 2: Clean Up artist-manager.tsx (CURRENT)
- [ ] Remove old function definitions
- [ ] Run tests
- [ ] Git commit: "refactor: use extracted dialog components"

### Checkpoint 3: Extract Display Components (NEXT - MEDIUM RISK)
- [ ] Extract ArtistVideosTable
- [ ] Extract VideoHighlightDialog
- [ ] Update artist-manager.tsx
- [ ] Run tests

### Checkpoint 4: Create Route Layout (COMPLEX - HIGH RISK)
- [ ] Create nested route structure
- [ ] Create layout components
- [ ] Create page components for each route
- [ ] Handle dynamic params (:artistId, :year, :videoId, etc.)
- [ ] Run all tests

### Checkpoint 5: Migrate Navigation (HIGH RISK)
- [ ] Update all Link/NavLink to point to new routes
- [ ] Update state management for route params
- [ ] Migrate dialogs to route-based (or keep modal approach)
- [ ] Final testing

---

## Risk Mitigation

1. **Keep old artist-manager.tsx** as fallback
2. **Run tests after each checkpoint** (we have 92 tests)
3. **Use git commits** to track progress
4. **Keep imports consistent**
5. **Test routing carefully** - deep linking is complex

---

## Why This Order?

1. **Dialogs First** (Phase 3a) ✅
   - Low risk, isolated components
   - Easy to test
   - Reduces file size immediately

2. **Clean Up** (Phase 3b) ⏳
   - Remove old code once extracted
   - Verify tests still pass
   - Build confidence

3. **Display Components** (Phase 3c)
   - Medium risk, more complex
   - Tables, lists, etc.
   - Builds on dialog extraction

4. **Route Structure** (Phase 3d)
   - Complex, requires React Router knowledge
   - **This is the main value** of Phase 3
   - Enables all future features

5. **Navigation Migration** (Phase 3e)
   - Final step, highest risk
   - Everything tied together
   - Long testing period

---

## Complexity Breakdown

| Phase | Complexity | Effort | Risk |
|-------|-----------|--------|------|
| 3a (Dialogs) | LOW | 2h | MINIMAL |
| 3b (Cleanup) | LOW | 1h | LOW |
| 3c (Display) | MEDIUM | 4h | MEDIUM |
| 3d (Routing) | HIGH | 6h | HIGH |
| 3e (Migration) | HIGH | 4h | VERY HIGH |
| **Total Phase 3** | **MEDIUM-HIGH** | **17h** | **MEDIUM** |

---

## Success Criteria After Phase 3

After all Phase 3 checkpoints:
- [x] No file > 400 lines
- [x] Each component has clear single responsibility
- [x] All tests passing
- [x] Junior dev can understand each file
- [x] No breaking changes
- [x] Deep routing works for artists
- [x] URL reflects code location
- [x] Can share URLs for specific video highlights
- [x] Browser back/forward works with routing

---

## Next: Phase 3b - Clean Up artist-manager.tsx Imports
