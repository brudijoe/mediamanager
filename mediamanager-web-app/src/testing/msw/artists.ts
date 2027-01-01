import type { ArtistWithMembersDto, YouTubeChannelDto } from "@/api/artists";
import { http } from "./http";
import { storedImagesHandler } from "./images";

/** An artist as `GET /artists` returns it: tripleS, unless overridden. */
export function makeArtist(overrides: Partial<ArtistWithMembersDto> = {}): ArtistWithMembersDto {
    return {
        id: 4,
        name: "tripleS",
        type: "group",
        gender: "female",
        status: "active",
        debutDate: null,
        isMusicOnly: false,
        imageFile: null,
        contractEnd: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        videoCount: 0,
        releaseCount: 0,
        videoRating: null,
        musicRating: null,
        keywords: [],
        relatedArtists: [],
        members: [],
        youtubeChannels: [],
        ...overrides,
    };
}

/** A YouTube channel of tripleS (artist 4), unless overridden. */
export function makeChannel(overrides: Partial<YouTubeChannelDto> = {}): YouTubeChannelDto {
    return {
        id: 8,
        artistId: 4,
        name: "tripleS official",
        url: "https://www.youtube.com/@triplescosmos/videos",
        type: "official",
        youtubeChannelId: null,
        memberIds: [],
        imageFile: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

type MemberDto = ArtistWithMembersDto["members"][number];

/** A member as part of `GET /artists`: active, in no other group, unless overridden. */
export function makeMember(overrides: Partial<MemberDto> & Pick<MemberDto, "id" | "name">): MemberDto {
    return {
        artistId: 4,
        idolId: null,
        status: "active",
        aliases: [],
        imageSourceUrl: null,
        imageFile: null,
        imageFocusX: 50,
        imageFocusY: 25,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        otherGroups: [],
        videoCount: 0,
        highlightCount: 0,
        keywords: [],
        ...overrides,
    };
}

/** Answers the artist list, e.g. for artist selects and the artist pages. */
export function artistsHandler(artists: ArtistWithMembersDto[]) {
    return http.get("/artists", ({ response }) => response(200).json({ artists }));
}

/**
 * A fake artists backend that remembers changes, like the real one: after
 * editing an artist, a member, or a YouTube channel, the next `GET /artists`
 * returns the new state. Tests add `backend.handlers` to the worker and can
 * check `backend.artists` to see what was saved.
 */
export function createArtistBackend(initialArtists: ArtistWithMembersDto[]) {
    let artists = [...initialArtists];
    let nextChannelId = 100;
    let nextArtistId = 100;

    function updateArtistWhere(
        matches: (artist: ArtistWithMembersDto) => boolean,
        change: (artist: ArtistWithMembersDto) => ArtistWithMembersDto,
    ) {
        artists = artists.map((artist) => (matches(artist) ? change(artist) : artist));
    }

    function findChannel(id: number) {
        return artists.flatMap((artist) => artist.youtubeChannels).find((channel) => channel.id === id);
    }

    const handlers = [
        http.get("/artists", ({ response }) => response(200).json({ artists })),

        // Like YouTube, which knows the name: here it is the handle, "@Effie" becomes "Effie".
        http.post("/artists/from-youtube-music", async ({ request, response }) => {
            const { url, ...input } = await request.json();
            const name = url.split("@").at(-1) ?? url;
            const existing = artists.find((artist) => artist.name.toLowerCase() === name.toLowerCase());
            if (existing) {
                return response(409).json({ error: "This artist has already been added.", artistId: existing.id });
            }
            const id = nextArtistId++;
            const channel = makeChannel({ id: nextChannelId++, artistId: id, name, url, type: "music" });
            const artist = makeArtist({ id, name, ...input, isMusicOnly: true, youtubeChannels: [channel] });
            artists = [...artists, artist];
            return response(201).json(artist);
        }),

        // Members and channels show their stored pictures.
        storedImagesHandler,

        http.patch("/artists/{id}", async ({ params, request, response }) => {
            const id = Number(params.id);
            const artist = artists.find((item) => item.id === id);
            if (!artist) {
                return response(404).json({ error: "Artist not found" });
            }
            const input = await request.json();
            const updated = { ...artist, ...input };
            updateArtistWhere((item) => item.id === id, () => updated);
            return response(200).json(updated);
        }),

        http.patch("/members/{id}", async ({ params, request, response }) => {
            const id = Number(params.id);
            const member = artists.flatMap((artist) => artist.members).find((item) => item.id === id);
            if (!member) {
                return response(404).json({ error: "Member not found" });
            }
            const { imageSourceUrl, ...input } = await request.json();
            const updated = { ...member, ...input };
            // Like the backend: undefined keeps the picture, null removes it, a link "downloads" one.
            if (imageSourceUrl === null) {
                updated.imageSourceUrl = null;
                updated.imageFile = null;
            }
            if (imageSourceUrl && imageSourceUrl !== member.imageSourceUrl) {
                updated.imageSourceUrl = imageSourceUrl;
                updated.imageFile = `members/${crypto.randomUUID()}.jpg`;
                updated.imageFocusX = input.imageFocusX ?? 50;
                updated.imageFocusY = input.imageFocusY ?? 25;
            }
            updateArtistWhere(
                (artist) => artist.id === member.artistId,
                (artist) => ({
                    ...artist,
                    members: artist.members.map((item) => (item.id === id ? updated : item)),
                }),
            );
            return response(200).json(updated);
        }),

        http.post("/artists/{artistId}/youtube-channels", async ({ params, request, response }) => {
            const artistId = Number(params.artistId);
            const { url, type, memberIds } = await request.json();
            const channel: YouTubeChannelDto = {
                id: nextChannelId++,
                artistId,
                name: "New channel",
                url,
                type,
                youtubeChannelId: null,
                memberIds: memberIds ?? [],
                imageFile: null,
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
            };
            updateArtistWhere(
                (artist) => artist.id === artistId,
                (artist) => ({ ...artist, youtubeChannels: [...artist.youtubeChannels, channel] }),
            );
            return response(201).json(channel);
        }),

        http.patch("/artists/youtube-channels/{id}", async ({ params, request, response }) => {
            const channel = findChannel(Number(params.id));
            if (!channel) {
                return response(404).json({ error: "YouTube channel not found" });
            }
            const { url, type, memberIds } = await request.json();
            // Like the backend: left out keeps the members, another type removes them.
            let savedMemberIds = memberIds ?? channel.memberIds;
            if (type !== "member") {
                savedMemberIds = [];
            }
            const updated = { ...channel, url, type, memberIds: savedMemberIds };
            updateArtistWhere(
                (artist) => artist.id === channel.artistId,
                (artist) => ({
                    ...artist,
                    youtubeChannels: artist.youtubeChannels.map((item) => (item.id === channel.id ? updated : item)),
                }),
            );
            return response(200).json(updated);
        }),

        http.delete("/artists/youtube-channels/{id}", ({ params, response }) => {
            const id = Number(params.id);
            artists = artists.map((artist) => ({
                ...artist,
                youtubeChannels: artist.youtubeChannels.filter((channel) => channel.id !== id),
            }));
            return response(204).empty();
        }),
    ];

    return {
        handlers,
        get artists() {
            return artists;
        },
    };
}
