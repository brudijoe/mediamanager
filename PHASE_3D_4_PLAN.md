# Phase 3d.4: Navigation Migration & Highlight Deep Linking

## Objective
Complete Phase 3d by migrating all navigation to use React Router links and adding highlight deep linking.

## Part 1: Highlight Deep Linking Route

### Create HighlightDetailPage
**Route**: `/artists/:artistId/videos_by_year/:year/:videoId/highlights/:highlightId`
**File**: `src/routes/artists/components/videos/highlight-detail-page.tsx`

#### What It Should Show
- Highlight details (description, timestamp, keywords)
- Member tags
- Video context (video title, link)
- Related highlights from same video or by same members

#### Implementation
```tsx
export function HighlightDetailPage() {
  const { highlightId, videoId } = useParams();
  const { data: links = [] } = useLinks();
  
  // Find video and highlight
  const video = links.find(l => l.id === Number(videoId));
  const highlight = video?.highlights?.find(h => h.id === Number(highlightId));
  
  // Show highlight details
}
```

#### Update App.tsx
Add nested route under VideoDetailPage:
```tsx
{
  path: "highlights/:highlightId",
  element: <HighlightDetailPage />,
}
```

---

## Part 2: Navigation Migration

### 1. Update ArtistsPage
**Current**: Shows artists in a list, probably with buttons/callbacks
**Target**: Link to `/artists/:artistId`

```tsx
// BEFORE
<button onClick={() => handleSelectArtist(artist)}>
  {artist.name}
</button>

// AFTER
<Link to={`/artists/${artist.id}`}>
  {artist.name}
</Link>
```

#### Files to Update
- `src/routes/artists/artists-page.tsx`
- Remove any `onSelectArtist` props from parent components

### 2. Update ArtistDetailPage
**Current**: May have buttons/callbacks for navigating to videos/channels
**Target**: Use `<Link>` to deep routes

```tsx
// If showing video list, link to videos_by_year:
<Link to={`/artists/${artistId}/videos_by_year`}>
  View all videos by year
</Link>

// If showing channels, link to channel detail:
<Link to={`/artists/${artistId}/youtube_channels/${channel.id}`}>
  {channel.name}
</Link>
```

#### Files to Update
- `src/routes/artists/components/artist/artist-detail-page.tsx`
- Look for `onClick` handlers → convert to `<Link>`

### 3. Update VideosGroupedByYearPage
**Current**: Probably shows years with handlers
**Target**: Link to `/artists/:artistId/videos_by_year/:year`

```tsx
// BEFORE
<button onClick={() => selectYear(year)}>
  {year}
</button>

// AFTER
<Link to={`/artists/${artistId}/videos_by_year/${year}`}>
  {year}
</Link>
```

#### Files to Update
- `src/routes/artists/components/videos/videos-grouped-by-year-page.tsx`

### 4. Update YearVideosPage
**Current**: Shows videos with handlers
**Target**: Link to `/artists/:artistId/videos_by_year/:year/:videoId`

```tsx
// BEFORE
<button onClick={() => selectVideo(video)}>
  {video.title}
</button>

// AFTER
<Link to={`/artists/${artistId}/videos_by_year/${year}/${video.id}`}>
  {video.title}
</Link>
```

#### Files to Update
- `src/routes/artists/components/videos/year-videos-page.tsx`

### 5. Update VideoDetailPage
**Current**: May have buttons for highlights
**Target**: Link to highlight detail page (optional for read-only page)

```tsx
// If adding link to highlight:
<Link to={`/artists/${artistId}/videos_by_year/${year}/${videoId}/highlights/${highlight.id}`}>
  {highlight.description}
</Link>
```

#### Files to Update
- `src/routes/artists/components/videos/video-detail-page.tsx`

---

## Part 3: Testing Deep Linking

### Manual Testing Checklist

1. **Direct URL Access**
   - [ ] Can access `/artists/123` directly and see artist detail
   - [ ] Can access `/artists/123/videos_by_year` directly and see years
   - [ ] Can access `/artists/123/videos_by_year/2026` directly and see year's videos
   - [ ] Can access `/artists/123/videos_by_year/2026/456` directly and see video detail
   - [ ] Can access `/artists/123/youtube_channels/789` directly and see channel
   - [ ] Can access `/artists/123/members/321` directly and see member

2. **Navigation**
   - [ ] Can navigate from artists list to artist detail
   - [ ] Can navigate from artist detail to video by year
   - [ ] Can navigate from year page to video list
   - [ ] Can navigate from video list to video detail
   - [ ] Can navigate from video detail to highlight detail
   - [ ] Can navigate back using browser back button

3. **Share Links**
   - [ ] Copy URL from browser address bar
   - [ ] Share with another browser tab/window
   - [ ] Paste URL and reload page
   - [ ] Data loads correctly (no need to click through)

4. **Deep Linking Examples**
   ```
   /artists/1                                  → Artist "tripleS"
   /artists/1/videos_by_year                   → All years with videos
   /artists/1/videos_by_year/2026              → 2026 videos
   /artists/1/videos_by_year/2026/123          → Video #123 details
   /artists/1/videos_by_year/2026/123/highlights/456  → Highlight #456
   /artists/1/youtube_channels/789             → Channel #789
   /artists/1/members/321                      → Member #321
   ```

---

## Part 4: Code Quality Review

### Checklist Before Completion

- [ ] No unused imports in any component
- [ ] All `onClick` handlers converted to `<Link>` navigation
- [ ] All route params checked with `if (!param)` guard
- [ ] All components < 250 lines
- [ ] TypeScript errors: 0
- [ ] Build passing
- [ ] All 92 tests passing
- [ ] No console warnings

---

## Implementation Order

1. Create HighlightDetailPage and add route
2. Update ArtistsPage navigation
3. Update ArtistDetailPage navigation
4. Update VideosGroupedByYearPage navigation
5. Update YearVideosPage navigation
6. Update VideoDetailPage navigation
7. Manual testing of all deep links
8. Code review for consistency
9. Final build & tests

---

## Expected Outcomes

After Phase 3d.4:
- ✅ All 7 nested route pages complete
- ✅ All navigation uses React Router links
- ✅ Deep linking works throughout app
- ✅ Back button works correctly
- ✅ Can share URLs and have them work
- ✅ Build passing: ~675 kB (est.)
- ✅ All tests passing
- ✅ Phase 3 is 100% COMPLETE

---

## Estimated Effort
- Highlight page: 1 hour
- Navigation migration: 2-3 hours
- Testing & fixes: 1-2 hours
- **Total Phase 3d.4: 4-6 hours**

**Phase 3 Complete Timeline:**
- Phase 3a-3c (complete): 11 hours ✅
- Phase 3d.1-3.3 (complete): ~6 hours ✅
- Phase 3d.4 (this plan): ~5 hours
- **Total Phase 3: ~22 hours**
