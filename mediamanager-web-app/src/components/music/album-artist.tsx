import { Users } from "lucide-react";
import { NameLink } from "@/components/common/name-link";
import { ProfilePicture } from "@/components/common/profile-picture";
import { useArtists } from "@/hooks/useArtists";
import { artistPath } from "@/lib/slug";
import type { AlbumDto } from "@/types/types";

type AlbumArtistSource = Pick<AlbumDto, "matchedArtistId" | "artistName">;

/** The saved artist of an album, or undefined while none matches (or the list failed to load). */
function useAlbumArtist(album: AlbumArtistSource) {
    // Only an extra: if the artists cannot be loaded, the name from YouTube Music still shows,
    // so no error is needed here and the album stays usable.
    const { data: artists = [] } = useArtists({ throwOnError: false });
    return artists.find((artist) => artist.id === album.matchedArtistId);
}

/** Picture and name of the album's artist; a link to the artist page once the artist is saved. */
export function AlbumArtist({ album }: { album: AlbumArtistSource }) {
    const artist = useAlbumArtist(album);

    if (!artist) {
        return (
            <span className="flex items-center gap-2 font-medium text-foreground">
                <ProfilePicture imageFile={null} name={album.artistName} placeholderIcon={Users} className="size-6" decorative />
                <span className="min-w-0 break-words">{album.artistName}</span>
            </span>
        );
    }

    return (
        <NameLink to={artistPath(artist.name)} className="flex max-w-full items-center gap-2 font-medium text-foreground">
            <ProfilePicture
                imageFile={artist.imageFile}
                name={artist.name}
                placeholderIcon={Users}
                className="size-6"
                decorative
            />
            <span className="min-w-0 break-words">{artist.name}</span>
        </NameLink>
    );
}
