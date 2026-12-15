import { Routes, Route, Navigate } from "react-router";
import { RootLayout } from "@/components/layout/root-layout";
import { VideosPage } from "@/routes/videos/videos-page";
import { KeywordsPage } from "@/routes/keywords/keywords-page";
import { ArtistsPage } from "@/routes/artists/artists-page";
import { MusicPage } from "@/routes/music/music-page";
import { EntertainmentPage } from "@/routes/entertainment/entertainment-page";
import { ArtistDetailLayout } from "@/routes/artists/components/artist/artist-detail-layout";
import { ArtistDetailPage } from "@/routes/artists/components/artist/artist-detail-page";
import { AlbumDetailPage } from "@/routes/artists/components/music/album-detail-page";
import { MemberDetailPage } from "@/routes/artists/components/members/member-detail-page";
import { KeywordDetailPage } from "@/routes/artists/components/keywords/keyword-detail-page";
import { VideoDetailPage } from "@/routes/artists/components/videos/video-detail-page";
import { ChannelDetailPage } from "@/routes/artists/components/youtube-channel/channel-detail-page";

function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route index element={<Navigate to="/videos" replace />} />
        <Route path="videos" element={<VideosPage />} />
        <Route path="keywords" element={<KeywordsPage />} />
        {/* Old URL, kept so bookmarks still work. */}
        <Route path="videos/keywords" element={<Navigate to="/keywords" replace />} />

        {/* Artists routes with slug-based routing */}
        <Route path="artists" element={<ArtistsPage />} />
        <Route path="artists/:artistSlug" element={<ArtistDetailLayout />}>
          <Route index element={<ArtistDetailPage />} />
          {/* Old URLs, kept so bookmarks still work. The tabs replaced them, and only there
              the music filters and "Import releases" are shown. */}
          <Route path="videos" element={<Navigate to=".." replace />} />
          <Route path="music" element={<Navigate to={{ pathname: "..", search: "?tab=music" }} replace />} />
          <Route path="music/:year/:albumId" element={<AlbumDetailPage />} />
          <Route path="videos/:year/:videoId" element={<VideoDetailPage />} />
          <Route path="channels/:channelId" element={<ChannelDetailPage />} />
          <Route path="members/:memberSlug" element={<MemberDetailPage />} />
          <Route path="keywords/:keyword" element={<KeywordDetailPage />} />
        </Route>

        <Route path="music" element={<MusicPage />} />
        <Route path="entertainment" element={<EntertainmentPage />} />
      </Route>
    </Routes>
  );
}

export default App;
