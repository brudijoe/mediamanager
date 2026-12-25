import type { AlbumDto, AlbumStatus, AlbumTrackDto, ReleaseType } from "@/types/types";
import type { ArtistWithMembersDto } from "@/api/artists";
import { formatGermanDate } from "@/lib/format-date";
import { slugify } from "@/lib/slug";

export const albumStatusLabels: Record<AlbumStatus, string> = {
    "to-listen": "To-Listen",
    listening: "Listening",
    listened: "Listened",
};

export const releaseTypeLabels: Record<ReleaseType, string> = {
    album: "Album",
    ep: "EP",
    single: "Single",
};

export const releaseTypes: ReleaseType[] = ["album", "ep", "single"];

/** "01.06.2026", or only "2026" when YouTube did not provide the exact date. */
export function formatReleaseDate(album: Pick<AlbumDto, "releaseDate" | "releaseYear">): string {
    if (album.releaseDate) {
        return formatGermanDate(album.releaseDate);
    }
    return String(album.releaseYear);
}

/** Plays the track inside its album, so YouTube Music continues with the next song. */
export function youtubeMusicTrackUrl(videoId: string, playlistId: string | null): string {
    const url = new URL("https://music.youtube.com/watch");
    url.searchParams.set("v", videoId);
    if (playlistId) {
        url.searchParams.set("list", playlistId);
    }
    return url.toString();
}

/** "1 release" / "3 releases". */
export function releaseCountLabel(count: number): string {
    if (count === 1) {
        return "1 release";
    }
    return `${count} releases`;
}

/** "1 song" / "7 songs". */
export function songCountLabel(count: number): string {
    if (count === 1) {
        return "1 song";
    }
    return `${count} songs`;
}

/** "1 song skipped" / "2 songs skipped". */
export function skippedSongsLabel(count: number): string {
    if (count === 1) {
        return "1 song skipped";
    }
    return `${count} songs skipped`;
}

export function countSkippedTracks(tracks: AlbumTrackDto[]): number {
    return tracks.filter((track) => track.skipped).length;
}

/** Rated and skipped songs are both done, so "5/5" means nothing is left to listen to. */
export function countDoneTracks(tracks: AlbumTrackDto[]): number {
    return tracks.filter((track) => track.rating !== null || track.skipped).length;
}

/** Joins the parts of a meta line with " · " and leaves out the empty ones. */
export function joinWithDots(parts: Array<string | null>): string {
    return parts.filter((part) => part !== null).join(" · ");
}

export function filterAlbumsByType(albums: AlbumDto[], types: ReleaseType[]): AlbumDto[] {
    return albums.filter((album) => types.includes(album.type));
}

/** Only listened albums belong to an artist's discography; the others are still on the Music page. */
export function listenedAlbumsOf(albums: AlbumDto[], artistId: number): AlbumDto[] {
    return albums.filter((album) => album.artistId === artistId && album.status === "listened");
}

/** All songs of these albums, e.g. for the average: every song counts the same, so a single does not weigh as much as a whole album. */
export function songsOf(albums: AlbumDto[]): AlbumTrackDto[] {
    return albums.flatMap((album) => album.tracks);
}

/**
 * The saved artist of an album. Albums get their artist only when they are listened (or
 * imported from an artist page), so until then the name from YouTube Music has to match:
 * compared like in the URL, so "YVES" finds "Yves".
 */
export function findAlbumArtist<Artist extends Pick<ArtistWithMembersDto, "id" | "name">>(
    album: Pick<AlbumDto, "artistId" | "artistName">,
    artists: Artist[],
): Artist | undefined {
    if (album.artistId !== null) {
        return artists.find((artist) => artist.id === album.artistId);
    }
    const albumSlug = slugify(album.artistName);
    return artists.find((artist) => slugify(artist.name) === albumSlug);
}

// Albums without an exact date only know their year, so they sort as if released on January 1st.
function releaseSortKey(album: Pick<AlbumDto, "releaseDate" | "releaseYear">): string {
    return album.releaseDate ?? `${album.releaseYear}-01-01`;
}

/** Groups albums by release year: newest year first, and the newest album first inside a year. */
export function groupAlbumsByYear(albums: AlbumDto[]): Array<{ year: number; albums: AlbumDto[] }> {
    const albumsByYear = new Map<number, AlbumDto[]>();
    for (const album of albums) {
        const albumsInYear = albumsByYear.get(album.releaseYear) ?? [];
        albumsInYear.push(album);
        albumsByYear.set(album.releaseYear, albumsInYear);
    }

    const years = Array.from(albumsByYear.keys()).sort((first, second) => second - first);
    return years.map((year) => {
        const albumsInYear = albumsByYear.get(year)!;
        albumsInYear.sort((first, second) => releaseSortKey(second).localeCompare(releaseSortKey(first)));
        return { year, albums: albumsInYear };
    });
}

export type RatedSong = {
    track: AlbumTrackDto;
    album: AlbumDto;
};

/**
 * All songs rated at least `minRating`, best first.
 * Songs with the same rating are shown by album (newest first) and then in album order.
 */
export function collectRatedSongs(albums: AlbumDto[], minRating: number): RatedSong[] {
    const songs: RatedSong[] = [];
    for (const album of albums) {
        for (const track of album.tracks) {
            if (track.rating !== null && track.rating >= minRating) {
                songs.push({ track, album });
            }
        }
    }

    return songs.sort((first, second) => {
        if (first.track.rating !== second.track.rating) {
            return second.track.rating! - first.track.rating!;
        }
        if (first.album.id !== second.album.id) {
            return releaseSortKey(second.album).localeCompare(releaseSortKey(first.album));
        }
        return first.track.position - second.track.position;
    });
}
