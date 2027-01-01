import type { TaggedVideo } from '../lib/tagged-videos.js';

/** A watched video of an artist without members, keywords and highlights, unless overridden. */
export function makeTaggedVideo(overrides: Partial<TaggedVideo> = {}): TaggedVideo {
    return {
        id: 1,
        status: 'watched',
        rating: null,
        artistId: 1,
        inEntertainment: false,
        keywords: [],
        memberIds: [],
        highlights: [],
        ...overrides,
    };
}
