import { Fragment } from "react";
import { NameLink } from "@/components/common/name-link";
import { artistPath } from "@/lib/slug";
import type { AlbumTrackDto } from "@/types/types";

/** The Artist column of a song: the album's artist and the guests from "feat. …"; saved artists are links. */
export function TrackPerformers({ performers }: { performers: AlbumTrackDto["performers"] }) {
    return (
        <span className="break-words">
            {performers.map(({ artistId, name }, index) => (
                <Fragment key={index}>
                    {index > 0 && ", "}
                    {artistId === null ? name : <NameLink to={artistPath(name)}>{name}</NameLink>}
                </Fragment>
            ))}
        </span>
    );
}
