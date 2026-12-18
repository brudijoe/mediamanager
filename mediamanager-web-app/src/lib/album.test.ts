import { describe, expect, it } from "vitest";
import { makeAlbum, makeTrack } from "@/testing/album-fixtures";
import {
    collectRatedSongs,
    countDoneTracks,
    countSkippedTracks,
    filterAlbumsByType,
    findAlbumArtist,
    formatReleaseDate,
    groupAlbumsByYear,
    listenedAlbumsOf,
    joinWithDots,
    releaseCountLabel,
    skippedSongsLabel,
    songCountLabel,
    youtubeMusicTrackUrl,
} from "./album";
import { formatGermanDate } from "./format-date";

describe("formatGermanDate", () => {
    it("uses the German day.month.year format", () => {
        expect(formatGermanDate("2026-11-25")).toBe("25.11.2026");
        expect(formatGermanDate("2026-06-01")).toBe("01.06.2026");
    });
});

describe("formatReleaseDate", () => {
    it("shows the exact date when it is known", () => {
        expect(formatReleaseDate({ releaseDate: "2026-06-01", releaseYear: 2026 })).toBe("01.06.2026");
    });

    it("falls back to the year", () => {
        expect(formatReleaseDate({ releaseDate: null, releaseYear: 2023 })).toBe("2023");
    });
});

describe("youtubeMusicTrackUrl", () => {
    it("opens the track inside its album playlist", () => {
        expect(youtubeMusicTrackUrl("gFyymeY7-7A", "OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo"))
            .toBe("https://music.youtube.com/watch?v=gFyymeY7-7A&list=OLAK5uy_keT1bopQp2dyhfNj8zQPARC-_nTP8Ibeo");
    });

    it("opens only the track without a playlist", () => {
        expect(youtubeMusicTrackUrl("gFyymeY7-7A", null)).toBe("https://music.youtube.com/watch?v=gFyymeY7-7A");
    });
});

describe("releaseCountLabel", () => {
    it("uses the singular for one release", () => {
        expect(releaseCountLabel(1)).toBe("1 release");
        expect(releaseCountLabel(2)).toBe("2 releases");
    });
});

describe("listenedAlbumsOf", () => {
    it("keeps only listened albums of the artist", () => {
        const albums = [
            makeAlbum({ id: 1, artistId: 4, status: "listened" }),
            makeAlbum({ id: 2, artistId: 4, status: "listening" }),
            makeAlbum({ id: 3, artistId: 9, status: "listened" }),
        ];

        expect(listenedAlbumsOf(albums, 4).map((album) => album.id)).toEqual([1]);
    });
});

describe("groupAlbumsByYear", () => {
    it("puts the newest year and the newest album first", () => {
        const groups = groupAlbumsByYear([
            makeAlbum({ id: 1, releaseDate: "2025-03-01", releaseYear: 2025 }),
            makeAlbum({ id: 2, releaseDate: "2026-02-01", releaseYear: 2026 }),
            makeAlbum({ id: 3, releaseDate: "2026-09-01", releaseYear: 2026 }),
            // Only the year is known, so it counts as January 1st.
            makeAlbum({ id: 4, releaseDate: null, releaseYear: 2026 }),
        ]);

        expect(groups.map((group) => [group.year, group.albums.map((album) => album.id)])).toEqual([
            [2026, [3, 2, 4]],
            [2025, [1]],
        ]);
    });
});

describe("collectRatedSongs", () => {
    const older = makeAlbum({
        id: 1,
        releaseDate: "2025-01-01",
        releaseYear: 2025,
        tracks: [
            makeTrack({ id: 11, position: 1, rating: 10 }),
            makeTrack({ id: 12, position: 2, rating: 8 }),
            makeTrack({ id: 13, position: 3, rating: null }),
        ],
    });
    const newer = makeAlbum({
        id: 2,
        releaseDate: "2026-01-01",
        releaseYear: 2026,
        tracks: [
            makeTrack({ id: 22, position: 2, rating: 10 }),
            makeTrack({ id: 21, position: 1, rating: 10 }),
            makeTrack({ id: 23, position: 3, rating: 9 }),
        ],
    });

    it("sorts by rating, then newest album, then album order", () => {
        const songs = collectRatedSongs([older, newer], 1);

        expect(songs.map((song) => song.track.id)).toEqual([21, 22, 11, 23, 12]);
    });

    it("leaves out songs below the minimum and unrated songs", () => {
        const songs = collectRatedSongs([older, newer], 9);

        expect(songs.map((song) => song.track.id)).toEqual([21, 22, 11, 23]);
    });
});

describe("skipped songs", () => {
    const tracks = [
        makeTrack({ id: 1, rating: 8 }),
        makeTrack({ id: 2, skipped: true }),
        makeTrack({ id: 3 }),
    ];

    it("counts skipped songs", () => {
        expect(countSkippedTracks(tracks)).toBe(1);
    });

    it("counts rated and skipped songs as done", () => {
        expect(countDoneTracks(tracks)).toBe(2);
    });

    it("uses singular and plural", () => {
        expect(skippedSongsLabel(1)).toBe("1 song skipped");
        expect(skippedSongsLabel(2)).toBe("2 songs skipped");
    });
});

describe("joinWithDots", () => {
    it("joins the parts and leaves out empty ones", () => {
        expect(joinWithDots(["11.10.2024", null, "1 song skipped"])).toBe("11.10.2024 · 1 song skipped");
    });
});

describe("filterAlbumsByType", () => {
    it("keeps only the chosen release types", () => {
        const albums = [makeAlbum({ id: 1, type: "album" }), makeAlbum({ id: 2, type: "single" })];
        expect(filterAlbumsByType(albums, ["single"]).map((album) => album.id)).toEqual([2]);
    });
});

describe("findAlbumArtist", () => {
    const artists = [{ id: 4, name: "tripleS" }, { id: 7, name: "Yves" }];

    it("uses the saved artist of the album", () => {
        expect(findAlbumArtist(makeAlbum({ artistId: 7, artistName: "tripleS" }), artists)?.name).toBe("Yves");
    });

    it("matches the name from YouTube Music while no artist is saved, ignoring case", () => {
        expect(findAlbumArtist(makeAlbum({ artistId: null, artistName: "YVES" }), artists)?.id).toBe(7);
    });

    it("finds nothing for an artist that is not saved", () => {
        expect(findAlbumArtist(makeAlbum({ artistId: null, artistName: "ARTMS" }), artists)).toBeUndefined();
    });
});

describe("songCountLabel", () => {
    it("uses the singular for one song", () => {
        expect(songCountLabel(1)).toBe("1 song");
        expect(songCountLabel(7)).toBe("7 songs");
    });
});
