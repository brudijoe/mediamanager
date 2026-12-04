# Phase 3d: Nested Routes & Deep Routing Implementation

**Status**: 🔄 IN PROGRESS
**Complexity**: HIGH
**Estimated Duration**: 6-8 hours
**Risk Level**: HIGH

## Goal

Convert flat ArtistManager component into proper nested React Router structure with deep linking support for:
- Artists list and detail
- Videos grouped by year
- Individual videos with highlights
- YouTube channels
- Band members

## Target Route Structure

```
/artists                                    → ArtistsListPage (all artists as cards)
  /:artistId                                → ArtistDetailLayout + ArtistDetailPage (default view)
    /videos_by_year                         → VideosGroupedByYearPage
      /:year                                → YearVideosPage
        /:videoId                           → VideoDetailPage
          /highlights                       → (default - show highlights in sidebar)
            /:highlightId                   → HighlightDetailPage
    /youtube_channels                       → YouTubeChannelsListPage
      /:channelId                           → YouTubeChannelDetailPage
    /members                                → MembersListPage
      /:memberId                            → MemberDetailPage
```

## Deep Linking Examples

```
/artists/123/videos_by_year/2026/456/highlights/789
  → Artist #123, Video #456 from 2026, Highlight #789 details
  → This is a valid deep link that should work directly
```

## Implementation Steps

### Phase 3d.1: Create Route Structure in App.tsx
- Modify route hierarchy to support nested params
- Create layout components for each level
- Ensure layout inheritance works properly

### Phase 3d.2: Create Page Components
For each route level, create corresponding page component:
- ArtistsListPage
- ArtistDetailLayout + ArtistDetailPage
- VideosGroupedByYearPage
- YearVideosPage
- VideoDetailPage
- HighlightDetailPage
- YouTubeChannelsListPage
- YouTubeChannelDetailPage
- MembersListPage
- MemberDetailPage

### Phase 3d.3: Migrate ArtistManager Logic
- Extract orchestration logic from ArtistManager
- Distribute to appropriate page components
- Keep extracted components (from Phase 3a-3c) as reusable UI

### Phase 3d.4: Update Navigation
- Replace inline navigation with React Router Links
- Update state management to use route params
- Test deep linking and browser history

## File Structure (Target)

```
src/routes/artists/
├── artists-page.tsx                        (Entry point - artists list)
├── components/
│   ├── artist-manager.tsx                  (Refactored - orchestration helper)
│   ├── artist/
│   │   ├── artist-form-dialog.tsx          ✅ DONE
│   │   ├── delete-artist-dialog.tsx        ✅ DONE
│   │   └── artist-detail-layout.tsx        (TODO - new)
│   ├── member/
│   │   ├── member-form-dialog.tsx          ✅ DONE
│   │   ├── delete-member-dialog.tsx        ✅ DONE
│   │   ├── member-list.tsx                 (TODO - new)
│   │   └── member-detail-page.tsx          (TODO - new)
│   ├── youtube-channel/
│   │   ├── channel-form-dialog.tsx         ✅ DONE
│   │   ├── delete-channel-dialog.tsx       ✅ DONE
│   │   ├── channel-list.tsx                (TODO - new)
│   │   └── channel-detail-page.tsx         (TODO - new)
│   └── videos/
│       ├── artist-videos-table.tsx         ✅ DONE
│       ├── video-highlight-dialog.tsx      ✅ DONE
│       ├── delete-video-button.tsx         ✅ DONE
│       ├── delete-video-highlight-button.tsx ✅ DONE
│       ├── videos-by-year-page.tsx         (TODO - new)
│       ├── year-videos-page.tsx            (TODO - new)
│       ├── video-detail-page.tsx           (TODO - new)
│       └── highlight-detail-page.tsx       (TODO - new)
│
└── [artistId]/
    ├── layout.tsx                          (Shared layout for artist pages)
    ├── page.tsx                            (Artist detail - members/channels)
    ├── videos_by_year/
    │   ├── layout.tsx
    │   ├── page.tsx
    │   └── [year]/
    │       ├── page.tsx
    │       └── [videoId]/
    │           ├── page.tsx
    │           └── highlights/
    │               └── [highlightId]/
    │                   └── page.tsx
    ├── youtube_channels/
    │   ├── page.tsx
    │   └── [channelId]/
    │       └── page.tsx
    └── members/
        ├── page.tsx
        └── [memberId]/
            └── page.tsx
```

## Challenges & Solutions

### Challenge 1: Multiple Levels of Dynamic Params
**Problem**: `/artists/:artistId/videos_by_year/:year/:videoId` has params at multiple levels
**Solution**: 
- Use useParams() at each level to get params
- Pass params as props through layout chain
- Or use React Router context

### Challenge 2: State Sharing Between Levels
**Problem**: Artist data needed at :artistId level and all nested levels
**Solution**:
- Fetch artist data at ArtistDetailLayout level
- Provide via context or props to children
- Or use URL params to fetch data as needed

### Challenge 3: Modal Dialogs vs Route-Based
**Problem**: Should dialogs be routes or stay as modals?
**Decision**: Keep as modals for now (simpler, URL doesn't reflect it)
- Forms still trigger from buttons
- Dialogs overlay on top of pages

### Challenge 4: Browser History
**Problem**: Deep links might not work if data not in URL
**Solution**: 
- Encode necessary IDs in URL params
- Fetch full data from API using URL params
- Ensure each route can be loaded independently

## Validation Checklist

After Phase 3d implementation:

- [ ] All routes created and render correctly
- [ ] Deep linking works (/artists/123/videos_by_year/2026/456/highlights/789)
- [ ] Browser back/forward works
- [ ] All 92 tests still passing
- [ ] No console errors
- [ ] ArtistManager reduced to ~300-400 lines
- [ ] Each page component < 200 lines
- [ ] No data fetching on wrong levels
- [ ] Loading states work correctly
- [ ] Error handling works for missing data

## Rollback Plan

If Phase 3d becomes too complex:
1. Keep all extracted components (Phases 3a-3c)
2. Fall back to flat ArtistsPage with inline components
3. Skip deep routing for now, focus on other features
4. Revisit in Phase 4 or later

## Next Phase: 3e - Navigation Migration

After 3d is complete, Phase 3e will:
- Replace all inline navigation with React Router Links
- Update state management for route params
- Migrate dialogs if needed
- Final integration testing
