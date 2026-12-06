import type { AlbumDto, AlbumStatus, ReleaseType } from "@/types/types";
import { formatGermanDate } from "@/lib/format-date";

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
