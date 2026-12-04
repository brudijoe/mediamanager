# Phase 3d.3: YouTube Channels & Members Detail Routes

## Objective
Implement nested route pages for YouTube channels and artist members with full deep linking support.

## Routes to Create

### 1. YouTubeChannelDetailPage
**Route**: `/artists/:artistId/youtube_channels/:channelId`
**File**: `src/routes/artists/components/youtube-channels/youtube-channel-detail-page.tsx`

#### What It Should Show
- Channel name and YouTube URL
- Channel description (if available)
- Video count for this channel
- Link to watch channel on YouTube
- List of videos from this channel (grouped by year)

#### Implementation Notes
- Use `useParams()` to get `artistId` and `channelId`
- Use `useOutletContext()` to get artist data
- Filter videos by channel ID: `useLinks()` data
- Create a reusable YearVideosForChannelPage or display inline

#### Component Structure
```tsx
export function YouTubeChannelDetailPage() {
  // Get params & artist from context
  // Find channel in artist.youtubeChannels
  // Show channel details
  // Show videos from this channel (grouped by year)
  // Link back to artist detail page
}
```

### 2. MemberDetailPage
**Route**: `/artists/:artistId/members/:memberId`
**File**: `src/routes/artists/components/members/member-detail-page.tsx`

#### What It Should Show
- Member name and status (active/former)
- Member aliases
- Associated artist name (if any)
- Highlights featuring this member (from all videos)
- Video timeline featuring this member (grouped by year)

#### Implementation Notes
- Use `useParams()` to get `artistId` and `memberId`
- Use `useOutletContext()` to get artist data
- Filter highlights by member ID: `useLinks()` → highlights → members
- Show all videos where member appears

#### Component Structure
```tsx
export function MemberDetailPage() {
  // Get params & artist from context
  // Find member in artist.members
  // Show member details
  // List all highlights featuring this member
  // Show videos grouped by year where member appears
  // Link back to artist detail page
}
```

### 3. App.tsx Route Additions
Add these nested routes under the artist layout:

```tsx
{
  index: true,
  element: <ArtistDetailPage />,
},
{
  path: "videos_by_year",
  element: <VideosGroupedByYearPage />,
  children: [
    {
      path: ":year",
      element: <YearVideosPage />,
      children: [
        {
          path: ":videoId",
          element: <VideoDetailPage />,
        },
      ],
    },
  ],
},
// NEW ROUTES BELOW
{
  path: "youtube_channels",
  element: <YouTubeChannelDetailPage />,
  children: [
    {
      path: ":channelId",
      element: <YouTubeChannelDetailPage />,
    },
  ],
},
{
  path: "members",
  element: <MemberDetailPage />,
  children: [
    {
      path: ":memberId",
      element: <MemberDetailPage />,
    },
  ],
},
```

## Design Pattern

Both pages will follow the same pattern as VideoDetailPage:

1. **Get Route Params**: `useParams()` for IDs
2. **Get Parent Context**: `useOutletContext()` for artist data
3. **Find Target**: Search in artist data for the specific item
4. **Show Details**: Display key information
5. **Show Related Data**: Videos/highlights connected to this item
6. **Navigation**: Link back to parent and to related items

## Implementation Steps

1. **Create YouTubeChannelDetailPage**
   - Display channel info
   - List videos from channel (grouped by year)
   - Add to App.tsx routes
   - Test with deep links

2. **Create MemberDetailPage**
   - Display member info
   - List highlights featuring member
   - Add to App.tsx routes
   - Test with deep links

3. **Create YouTubeChannelsListPage** (if needed)
   - Alternative: Show all channels as cards
   - Or use ArtistDetailPage collapsible already has this

4. **Create MembersListPage** (if needed)
   - Alternative: Show all members as cards
   - Or use ArtistDetailPage collapsible already has this

## Code Size Targets
- YouTubeChannelDetailPage: ~120-150 lines
- MemberDetailPage: ~120-150 lines
- Total: ~240-300 lines of new code

## Testing Checklist
- [ ] Build passes, 0 TypeScript errors
- [ ] All 92 tests still passing
- [ ] Can navigate to /artists/:id/youtube_channels/:channelId
- [ ] Can navigate to /artists/:id/members/:memberId
- [ ] Deep links work and show correct data
- [ ] Back button navigates correctly
- [ ] No unused imports

## Notes

### YouTube Channels
- Stored in `artist.youtubeChannels` array
- Each has: id, url, name, description?, videoCount
- Used to group videos by channel

### Members
- Stored in `artist.members` array
- Each has: id, name, status, aliases, artistName
- Associated with videos via highlights
- Highlights store member IDs in `highlight.members` array

### Potential Issues to Watch
1. **Member Not Found**: Handle gracefully with error message
2. **Channel Not Found**: Handle gracefully with error message
3. **No Videos/Highlights**: Show empty state with helpful message
4. **Performance**: Filtering large video lists in memory is fine for now
