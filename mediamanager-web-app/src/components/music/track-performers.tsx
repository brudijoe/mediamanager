import { Fragment } from "react";
import { NameLink } from "@/components/common/name-link";
import { useArtists } from "@/hooks/useArtists";
import { artistPath } from "@/lib/slug";
import { trackPerformers, type TrackPerformer } from "@/lib/track-performers";
import type { AlbumDto } from "@/types/types";

function PerformerName({ performer }: { performer: TrackPerformer }) {
    if (performer.kind === "name") {
        return <>{performer.name}</>;
    }
    return <NameLink to={artistPath(performer.artist.name)}>{performer.artist.name}</NameLink>;
}

type TrackPerformersProps = {
    title: string;
    album: Pick<AlbumDto, "matchedArtistId" | "artistName">;
};

/** The Artist column of a song: the album's artist and the guests from "feat. …"; saved artists are links. */
export function TrackPerformers({ title, album }: TrackPerformersProps) {
    // Only an extra: without the artist list the names from YouTube Music still show.
    const { data: artists = [] } = useArtists({ throwOnError: false });
    const albumArtist = artists.find((artist) => artist.id === album.matchedArtistId);
    const performers = trackPerformers(title, album.artistName, albumArtist, artists);

    return (
        <span className="break-words">
            {performers.map((performer, index) => (
                <Fragment key={index}>
                    {index > 0 && ", "}
                    <PerformerName performer={performer} />
                </Fragment>
            ))}
        </span>
    );
}
