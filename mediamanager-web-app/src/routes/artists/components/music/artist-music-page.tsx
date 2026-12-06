import { useState } from "react";
import { useOutletContext } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Toolbar } from "@/components/layout/toolbar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAlbums } from "@/hooks/useAlbums";
import { listenedAlbumsOf } from "@/lib/album";
import { ArtistReleases } from "./artist-releases";
import { ArtistSongs, SongFilterSelect } from "./artist-songs";
import { ImportReleasesDialog } from "./import-releases-dialog";

type MusicTab = "releases" | "songs";

function ArtistMusicSkeleton() {
    return (
        <div className="space-y-3" role="status" aria-label="Loading music">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
        </div>
    );
}

/**
 * Music tab of the artist page: the listened releases by year, and the best songs.
 * Albums that are still being listened to stay on the Music page.
 */
export function ArtistMusicPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const { data: albums = [], isPending, isError } = useAlbums();
    const [selectedTab, setSelectedTab] = useState<MusicTab>("releases");
    // Starts with the favorites; lower ratings are one click away.
    const [minRating, setMinRating] = useState("10");

    if (isPending) {
        return <ArtistMusicSkeleton />;
    }
    if (isError) {
        return <p role="alert" className="text-sm text-destructive">The music could not be loaded.</p>;
    }

    const artistAlbums = listenedAlbumsOf(albums, artist.id);

    // The filter only applies to songs; on Releases the main action is the import.
    let action = <ImportReleasesDialog artistId={artist.id} artistName={artist.name} />;
    if (selectedTab === "songs") {
        action = <SongFilterSelect minRating={minRating} onChange={setMinRating} />;
    }

    return (
        <Tabs value={selectedTab} onValueChange={(value) => setSelectedTab(value as MusicTab)}>
            <Toolbar action={action}>
                <TabsList aria-label="Music views">
                    <TabsTrigger value="releases">Releases</TabsTrigger>
                    <TabsTrigger value="songs">Songs</TabsTrigger>
                </TabsList>
            </Toolbar>

            {/* keepMounted: opened years stay open when switching to Songs and back. */}
            <TabsContent value="releases" keepMounted className="mt-6">
                <ArtistReleases artistName={artist.name} albums={artistAlbums} />
            </TabsContent>

            <TabsContent value="songs" className="mt-6">
                <ArtistSongs artistName={artist.name} albums={artistAlbums} minRating={minRating} />
            </TabsContent>
        </Tabs>
    );
}
