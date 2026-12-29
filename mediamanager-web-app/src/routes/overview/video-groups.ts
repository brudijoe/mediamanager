import type { NewVideoDto } from "@/api/new-videos";
import { compareNames } from "@/lib/compare-names";

export type VideoGroup = {
    /** The ids of the artists; empty for Entertainment. */
    key: string;
    name: string;
    /** Whose channels these are, usually one; empty for Entertainment. */
    artists: NewVideoDto["artists"];
    videos: NewVideoDto[];
};

function byName(first: { name: string }, second: { name: string }) {
    return compareNames(first.name, second.name);
}

/**
 * The videos below their artist, whatever channel they come from; Entertainment comes last. The groups are
 * sorted by name, not by their newest video: so none moves when new videos arrive while the user sorts.
 */
export function groupByArtist(videos: NewVideoDto[]): VideoGroup[] {
    const artistGroups = new Map<string, VideoGroup>();
    const entertainment: VideoGroup = { key: "", name: "Entertainment", artists: [], videos: [] };

    for (const video of videos) {
        if (video.artists.length === 0) {
            entertainment.videos.push(video);
            continue;
        }
        // A channel of several artists gets a group of its own ("ARTMS, tripleS"), or its videos would
        // have to be sorted twice.
        const artists = [...video.artists].sort(byName);
        const key = artists.map((artist) => artist.id).join("-");
        const name = artists.map((artist) => artist.name).join(", ");
        const group = artistGroups.get(key) ?? { key, name, artists, videos: [] };
        group.videos.push(video);
        artistGroups.set(key, group);
    }

    const groups = [...artistGroups.values()].sort(byName);
    return entertainment.videos.length > 0 ? [...groups, entertainment] : groups;
}
