import { Fragment } from "react";
import { NameLink } from "@/components/common/name-link";
import { artistPath } from "@/lib/slug";
import type { VideoGroup } from "../video-groups";

/** The name of a group; it leads to the artist, for a channel of several artists to each of them. */
export function GroupTitle({ group }: { group: VideoGroup }) {
    if (group.artists.length === 0) {
        return <NameLink to="/entertainment">{group.name}</NameLink>;
    }
    return (
        // One element, because the heading puts a gap between its parts.
        <span>
            {group.artists.map((artist, index) => (
                <Fragment key={artist.id}>
                    {index > 0 && ", "}
                    <NameLink to={artistPath(artist.name)}>{artist.name}</NameLink>
                </Fragment>
            ))}
        </span>
    );
}
