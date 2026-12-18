import { Fragment } from "react";
import { Link } from "react-router";
import { useArtists } from "@/hooks/useArtists";
import { findAlbumArtist } from "@/lib/album";
import { artistPath } from "@/lib/slug";
import { trackPerformers, type TrackPerformer } from "@/lib/track-performers";
import type { AlbumDto } from "@/types/types";

const linkClassName = "rounded-md outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

function PerformerName({ performer }: { performer: TrackPerformer }) {
    if (performer.kind === "name") {
        return <>{performer.name}</>;
    }
    return (
        <Link to={artistPath(performer.artist.name)} className={linkClassName}>
            {performer.artist.name}
        </Link>
    );
}

type TrackPerformersProps = {
    title: string;
    album: Pick<AlbumDto, "artistId" | "artistName">;
};

/** The Artist column of a song: the album's artist and the guests from "feat. …"; saved artists are links. */
export function TrackPerformers({ title, album }: TrackPerformersProps) {
    // Only an extra: without the artist list the names from YouTube Music still show.
    const { data: artists = [] } = useArtists({ throwOnError: false });
    const albumArtist = findAlbumArtist(album, artists);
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
