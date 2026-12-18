import { Users } from "lucide-react";
import { Link } from "react-router";
import { cn } from "cn";
import { ProfilePicture } from "@/components/common/profile-picture";
import { useArtists } from "@/hooks/useArtists";
import { findAlbumArtist } from "@/lib/album";
import { artistPath } from "@/lib/slug";
import { officialChannelImageFile } from "@/lib/youtube-channel-type";
import type { AlbumDto } from "@/types/types";

type AlbumArtistSource = Pick<AlbumDto, "artistId" | "artistName">;

/** The saved artist of an album, or undefined while none matches (or the list failed to load). */
function useAlbumArtist(album: AlbumArtistSource) {
    // Only an extra: if the artists cannot be loaded, the name from YouTube Music still shows,
    // so no error is needed here and the album stays usable.
    const { data: artists = [] } = useArtists({ throwOnError: false });
    return findAlbumArtist(album, artists);
}

const artistLinkClassName =
    "rounded-md outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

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
        <Link
            to={artistPath(artist.name)}
            className={cn("flex max-w-full items-center gap-2 font-medium text-foreground", artistLinkClassName)}
        >
            <ProfilePicture
                imageFile={officialChannelImageFile(artist)}
                name={artist.name}
                placeholderIcon={Users}
                className="size-6"
                decorative
            />
            <span className="min-w-0 break-words">{artist.name}</span>
        </Link>
    );
}

/** Only the name, e.g. in the Artist column of the songs; a link once the artist is saved. */
export function AlbumArtistName({ album }: { album: AlbumArtistSource }) {
    const artist = useAlbumArtist(album);

    if (!artist) {
        return <span className="break-words">{album.artistName}</span>;
    }
    return (
        <Link to={artistPath(artist.name)} className={cn("break-words", artistLinkClassName)}>
            {artist.name}
        </Link>
    );
}
