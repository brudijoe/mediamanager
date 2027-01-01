type NamedArtist = { id: number; name: string };

/** Whose video or album something is. */
export type Owner = {
    name: string;
    /** The saved artists, usually one; empty when none is saved. */
    artists: NamedArtist[];
    /** Where the group stands: artists by name, then Entertainment, then what belongs to nobody yet. */
    position: "artist" | "entertainment" | "unknown";
};

export type ArtistGroup<Item> = { key: string; owner: Owner; items: Item[] };

const positions: Array<Owner["position"]> = ["artist", "entertainment", "unknown"];

function compareNames(first: { name: string }, second: { name: string }) {
    return first.name.localeCompare(second.name, undefined, { sensitivity: "base" });
}

const entertainmentOwner: Owner = { name: "Entertainment", artists: [], position: "entertainment" };
const unknownOwner: Owner = { name: "Unknown artist", artists: [], position: "unknown" };

function artistsOwner(artists: NamedArtist[]): Owner {
    const sortedArtists = [...artists].sort(compareNames);
    return { name: sortedArtists.map((artist) => artist.name).join(", "), artists: sortedArtists, position: "artist" };
}

/** A new video comes from a saved channel: from that of an artist, else from one of Entertainment. */
export function newVideoOwner(video: { artists: NamedArtist[] }): Owner {
    return video.artists.length > 0 ? artistsOwner(video.artists) : entertainmentOwner;
}

/** A saved video can also come from a channel that is not saved. */
export function videoOwner(video: { artists: NamedArtist[]; entertainmentChannelId: number | null }): Owner {
    if (video.artists.length === 0 && video.entertainmentChannelId === null) {
        return unknownOwner;
    }
    return newVideoOwner(video);
}

/** An album always has the name from YouTube Music, also when its artist is not saved. */
export function albumOwner(album: { matchedArtistId: number | null; matchedArtistName: string | null; artistName: string }): Owner {
    if (album.matchedArtistId === null) {
        return { name: album.artistName, artists: [], position: "artist" };
    }
    return artistsOwner([{ id: album.matchedArtistId, name: album.matchedArtistName ?? album.artistName }]);
}

function compareOwners(first: Owner, second: Owner) {
    return positions.indexOf(first.position) - positions.indexOf(second.position) || compareNames(first, second);
}

/**
 * The items below their artist. The groups are sorted by name, not by their newest item: so none moves
 * when new ones arrive. Something of several artists gets a group of its own ("ARTMS, tripleS"), or it
 * would be listed twice.
 */
export function groupByArtist<Item>(items: Item[], ownerOf: (item: Item) => Owner): Array<ArtistGroup<Item>> {
    const groups = new Map<string, ArtistGroup<Item>>();

    for (const item of items) {
        const owner = ownerOf(item);
        // Without a saved artist only the name is left to tell the groups apart.
        const key = owner.artists.map((artist) => artist.id).join("-") || owner.name;
        const group = groups.get(key) ?? { key, owner, items: [] };
        group.items.push(item);
        groups.set(key, group);
    }

    return [...groups.values()].sort((first, second) => compareOwners(first.owner, second.owner));
}
