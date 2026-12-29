import { findByArtistName } from './artist-name.js';

type ArtistName = { id: number; name: string };

/** Who sings a song. `artistId` is null for someone who is not saved as an artist. */
export type TrackPerformer = { artistId: number | null; name: string };

// "Too Much (feat. AKRIILA)", "Song [ft. X & Y]", "Song (featuring X)".
const FEATURING_PATTERN = /[([]\s*(?:feat\.?|ft\.?|featuring)\s+([^()[\]]+?)\s*[)\]]/i;
// "X & Y", "X, Y", "X and Y".
const NAME_SEPARATOR_PATTERN = /\s*(?:&|,|\band\b)\s*/i;

/** A saved artist is called as in the app, however YouTube Music spells the name. */
function toPerformer(artist: ArtistName | undefined, name: string): TrackPerformer {
    if (artist) {
        return { artistId: artist.id, name: artist.name };
    }
    return { artistId: null, name };
}

/**
 * The performers of a song: the album's artist, then the featured artists from its title (ADR 0054).
 * Read from the title, because YouTube Music's credits name the same guests, and often none at all.
 */
export function trackPerformers(
    title: string,
    album: { artistName: string; matchedArtistId: number | null },
    artists: ArtistName[],
): TrackPerformer[] {
    const albumArtist = artists.find((artist) => artist.id === album.matchedArtistId);
    const performers = [toPerformer(albumArtist, album.artistName)];

    const featuring = FEATURING_PATTERN.exec(title);
    if (!featuring) {
        return performers;
    }
    const guests = featuring[1].split(NAME_SEPARATOR_PATTERN).filter((name) => name !== '');
    return [...performers, ...guests.map((name) => toPerformer(findByArtistName(artists, name), name))];
}
