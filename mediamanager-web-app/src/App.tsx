import { Routes, Route } from "react-router";
import { RootLayout } from "@/components/layout/root-layout";
import { VideosPage } from "@/routes/videos/videos-page";
import { ArtistsPage } from "@/routes/artists/artists-page";
import { MusicPage } from "@/routes/music/music-page";
import { EntertainmentPage } from "@/routes/entertainment/entertainment-page";

function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route index element={<VideosPage />} />
        <Route path="videos" element={<VideosPage />} />
        <Route path="artists" element={<ArtistsPage />} />
        <Route path="music" element={<MusicPage />} />
        <Route path="entertainment" element={<EntertainmentPage />} />
      </Route>
    </Routes>
  );
}

export default App;
