import { Routes, Route } from "react-router";
import { RootLayout } from "@/components/layout/root-layout";
import { VideosPage } from "@/routes/videos/videos-page";
import { ArtistsPage } from "@/routes/artists/artists-page";
import { MusicPage } from "@/routes/music/music-page";
import { EntertainmentPage } from "@/routes/entertainment/entertainment-page";
import { ArtistDetailLayout } from "@/routes/artists/components/artist/artist-detail-layout";
import { ArtistDetailPage } from "@/routes/artists/components/artist/artist-detail-page";
import { VideosGroupedByYearPage } from "@/routes/artists/components/videos/videos-grouped-by-year-page";

function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route index element={<VideosPage />} />
        <Route path="videos" element={<VideosPage />} />
        
        {/* Artists routes with nested structure */}
        <Route path="artists" element={<ArtistsPage />} />
        <Route path="artists/:artistId" element={<ArtistDetailLayout />}>
          <Route index element={<ArtistDetailPage />} />
          <Route path="videos_by_year" element={<VideosGroupedByYearPage />} />
        </Route>
        
        <Route path="music" element={<MusicPage />} />
        <Route path="entertainment" element={<EntertainmentPage />} />
      </Route>
    </Routes>
  );
}

export default App;
