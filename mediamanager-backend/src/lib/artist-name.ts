// "YVES", "Yves" and "yves!" are the same artist: only letters and digits count, without accents
// and case. The app builds an artist's URL alike (`slugify`), so two artists that are the same
// here would also share a URL.
function comparableName(name: string): string {
    const comparable = name
        .normalize('NFKD') // split "é" into "e" + accent mark
        .replace(/\p{M}/gu, '')
        .normalize('NFC') // join Hangul again
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '');
    // A name of only symbols must not match every other one.
    return comparable || name;
}

/** The saved artist with this name, however YouTube spells it. */
export function findByArtistName<Artist extends { name: string }>(artists: Artist[], name: string): Artist | undefined {
    const wanted = comparableName(name);
    return artists.find((artist) => comparableName(artist.name) === wanted);
}
