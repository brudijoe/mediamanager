import type { ArtistWithMembersDto } from "@/api/artists";
import { slugify } from "@/lib/slug";

/** Who sings a song: a saved artist (a link) or only a name. */
export type TrackPerformer =
    | { kind: "artist"; artist: ArtistWithMembersDto }
    | { kind: "name"; name: string };

// "Too Much (feat. AKRIILA)", "Song [ft. X & Y]", "Song (featuring X)".
const FEATURING_PATTERN = /[([]\s*(?:feat\.?|ft\.?|featuring)\s+([^()[\]]+?)\s*[)\]]/i;
// "X & Y", "X, Y", "X and Y".
const NAME_SEPARATOR_PATTERN = /\s*(?:&|,|\band\b)\s*/i;

function findSavedArtist(name: string, artists: ArtistWithMembersDto[]): ArtistWithMembersDto | undefined {
    return artists.find((artist) => slugify(artist.name) === slugify(name));
}

/**
 * The performers of a song: the album's artist, then the featured artists from its title.
 * Read from the title, because YouTube Music's credits name the same guests, and often none at all.
 */
export function trackPerformers(
    title: string,
    albumArtistName: string,
    albumArtist: ArtistWithMembersDto | undefined,
    artists: ArtistWithMembersDto[],
): TrackPerformer[] {
    const performers: TrackPerformer[] = [];
    if (albumArtist) {
        performers.push({ kind: "artist", artist: albumArtist });
    } else {
        performers.push({ kind: "name", name: albumArtistName });
    }

    const featuring = FEATURING_PATTERN.exec(title);
    if (!featuring) {
        return performers;
    }
    const names = featuring[1].split(NAME_SEPARATOR_PATTERN).filter((name) => name !== "");
    for (const name of names) {
        const artist = findSavedArtist(name, artists);
        if (artist) {
            performers.push({ kind: "artist", artist });
        } else {
            performers.push({ kind: "name", name });
        }
    }
    return performers;
}
