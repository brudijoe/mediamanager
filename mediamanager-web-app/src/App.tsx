import { Routes, Route, Navigate } from "react-router";
import { RootLayout } from "@/components/layout/root-layout";
import { OverviewPage } from "@/routes/overview/overview-page";
import { SubscriptionsPage } from "@/routes/subscriptions/subscriptions-page";
import { VideosPage } from "@/routes/videos/videos-page";
import { OldKeywordRedirect } from "@/routes/tags/old-keyword-redirect";
import { TagGroupPage } from "@/routes/tags/tag-group-page";
import { TagPage } from "@/routes/tags/tag-page";
import { TagsPage } from "@/routes/tags/tags-page";
import { CoveragePage } from "@/routes/coverage/coverage-page";
import { CoverageYearPage } from "@/routes/coverage/coverage-year-page";
import { BackupPage } from "@/routes/system/backup-page";
import { OldCoverageRedirect } from "@/routes/system/old-coverage-redirect";
import { RaspberryPiPage } from "@/routes/system/raspberry-pi-page";
import { StoragePage } from "@/routes/system/storage-page";
import { SystemPage } from "@/routes/system/system-page";
import { SystemStatusPage } from "@/routes/system/system-status-page";
import { TestsPage } from "@/routes/system/tests-page";
import { ArtistsPage } from "@/routes/artists/artists-page";
import { ImportedSongsPage } from "@/routes/music/imported-songs-page";
import { MusicPage } from "@/routes/music/music-page";
import { EntertainmentChannelLayout } from "@/routes/entertainment/entertainment-channel-layout";
import { EntertainmentChannelPage } from "@/routes/entertainment/entertainment-channel-page";
import { EntertainmentPage } from "@/routes/entertainment/entertainment-page";
import { EntertainmentVideoPage } from "@/routes/entertainment/entertainment-video-page";
import { EntertainmentYearPage } from "@/routes/entertainment/entertainment-year-page";
import { ArtistDetailLayout } from "@/routes/artists/components/artist/artist-detail-layout";
import { ArtistDetailPage } from "@/routes/artists/components/artist/artist-detail-page";
import { ArtistDetailsPage } from "@/routes/artists/components/artist/artist-details-page";
import { ArtistChannelsPage, ArtistMembersPage, ArtistRelatedPage } from "@/routes/artists/components/artist/artist-section-pages";
import { ArtistMusicPage, ArtistMusicYearPage } from "@/routes/artists/components/music/artist-music-page";
import { ArtistVideosPage, ArtistVideoYearPage } from "@/routes/artists/components/videos/artist-videos-page";
import { ArtistHighlightsPage, ArtistHighlightYearPage } from "@/routes/artists/components/highlights/artist-highlights-page";
import { AlbumDetailPage } from "@/routes/artists/components/music/album-detail-page";
import { MemberChannelsPage } from "@/routes/artists/components/members/member-channels-page";
import { MemberDetailPage } from "@/routes/artists/components/members/member-detail-page";
import { MemberDetailsPage } from "@/routes/artists/components/members/member-details-page";
import { MemberHighlightsPage, MemberHighlightYearPage } from "@/routes/artists/components/members/member-highlights-page";
import { MemberVideosPage, MemberVideoYearPage } from "@/routes/artists/components/members/member-videos-page";
import { OldKeywordPageRedirect } from "@/routes/artists/components/keywords/old-keyword-page-redirect";
import { VideoDetailPage } from "@/routes/artists/components/videos/video-detail-page";
import { ChannelDetailPage } from "@/routes/artists/components/youtube-channel/channel-detail-page";

function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="subscriptions" element={<SubscriptionsPage />} />
        <Route path="videos" element={<VideosPage />} />
        <Route path="tags" element={<TagsPage />} />
        <Route path="tags/:group" element={<TagGroupPage />} />
        <Route path="tags/:group/:tag" element={<TagPage />} />
        {/* Links from before the Tags page (ADR 0038). */}
        <Route path="keywords" element={<Navigate to="/tags" replace />} />
        <Route path="keywords/:keyword" element={<OldKeywordRedirect />} />
        <Route path="system" element={<SystemPage />} />
        <Route path="system/status" element={<SystemStatusPage />} />
        <Route path="system/storage" element={<StoragePage />} />
        <Route path="system/backup" element={<BackupPage />} />
        <Route path="system/raspberry-pi" element={<RaspberryPiPage />} />
        <Route path="system/coverage" element={<CoveragePage />} />
        <Route path="system/coverage/:year" element={<CoverageYearPage />} />
        <Route path="system/tests" element={<TestsPage />} />
        {/* Coverage moved below System; old bookmarks still work. */}
        <Route path="coverage" element={<OldCoverageRedirect />} />
        <Route path="coverage/:year" element={<OldCoverageRedirect />} />
        {/* Old URL, kept so bookmarks still work. */}
        <Route path="videos/keywords" element={<Navigate to="/tags" replace />} />

        {/* Artists routes with slug-based routing */}
        <Route path="artists" element={<ArtistsPage />} />
        <Route path="artists/:artistSlug" element={<ArtistDetailLayout />}>
          <Route index element={<ArtistDetailPage />} />
          <Route path="details" element={<ArtistDetailsPage />} />
          <Route path="videos" element={<ArtistVideosPage />} />
          <Route path="videos/:year" element={<ArtistVideoYearPage />} />
          <Route path="videos/:year/:videoId" element={<VideoDetailPage />} />
          <Route path="highlights" element={<ArtistHighlightsPage />} />
          <Route path="highlights/:year" element={<ArtistHighlightYearPage />} />
          <Route path="music" element={<ArtistMusicPage />} />
          <Route path="music/:year" element={<ArtistMusicYearPage />} />
          <Route path="music/:year/:albumId" element={<AlbumDetailPage />} />
          <Route path="channels" element={<ArtistChannelsPage />} />
          <Route path="channels/:channel" element={<ChannelDetailPage />} />
          <Route path="members" element={<ArtistMembersPage />} />
          <Route path="members/:memberSlug" element={<MemberDetailPage />} />
          <Route path="members/:memberSlug/details" element={<MemberDetailsPage />} />
          <Route path="members/:memberSlug/channels" element={<MemberChannelsPage />} />
          <Route path="members/:memberSlug/videos" element={<MemberVideosPage />} />
          <Route path="members/:memberSlug/videos/:year" element={<MemberVideoYearPage />} />
          <Route path="members/:memberSlug/highlights" element={<MemberHighlightsPage />} />
          <Route path="members/:memberSlug/highlights/:year" element={<MemberHighlightYearPage />} />
          <Route path="related" element={<ArtistRelatedPage />} />
          <Route path="keywords/:keyword" element={<OldKeywordPageRedirect />} />
        </Route>

        <Route path="music" element={<MusicPage />} />
        <Route path="music/imported" element={<ImportedSongsPage />} />
        <Route path="entertainment" element={<EntertainmentPage />} />
        <Route path="entertainment/:channel" element={<EntertainmentChannelLayout />}>
          <Route index element={<EntertainmentChannelPage />} />
          <Route path=":year" element={<EntertainmentYearPage />} />
          <Route path="videos/:videoId" element={<EntertainmentVideoPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
