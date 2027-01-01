import { Fragment } from "react";
import { NameLink } from "@/components/common/name-link";
import type { Owner } from "@/lib/artist-groups";
import { artistPath } from "@/lib/slug";

/** Whose videos or albums these are; it leads to the artist, for several to each of them. Plain text when nobody is saved. */
export function OwnerName({ owner }: { owner: Owner }) {
    if (owner.position === "entertainment") {
        return <NameLink to="/entertainment">{owner.name}</NameLink>;
    }
    if (owner.artists.length === 0) {
        return <span>{owner.name}</span>;
    }
    return (
        // One element, because the heading puts a gap between its parts.
        <span>
            {owner.artists.map((artist, index) => (
                <Fragment key={artist.id}>
                    {index > 0 && ", "}
                    <NameLink to={artistPath(artist.name)}>{artist.name}</NameLink>
                </Fragment>
            ))}
        </span>
    );
}
