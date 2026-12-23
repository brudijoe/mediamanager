import { Link } from "react-router";
import type { OtherGroupDto } from "@/api/artists";
import { Badge } from "@/components/ui/badge";
import { memberPath } from "@/lib/slug";
import { getOtherGroupLabel, isPastGroup } from "./other-group-label";

type OtherGroupsProps = {
    otherGroups: OtherGroupDto[];
    /** Links need to be off inside an element that is already a link (the member card). */
    withVideos?: boolean;
};

/** Shows the other artists of the same person, e.g. IVE on Wonyoung's IZ*ONE card. */
export function OtherGroups({ otherGroups, withVideos = false }: OtherGroupsProps) {
    if (otherGroups.length === 0) {
        return null;
    }

    return (
        <ul aria-label="Other groups" className="flex flex-wrap gap-1">
            {otherGroups.map((group) => {
                const label = getOtherGroupLabel(group);
                // Current groups stand out; past ones are only outlined.
                let variant: "secondary" | "outline" = "secondary";
                if (isPastGroup(group)) {
                    variant = "outline";
                }

                return (
                    <li key={group.artistId} className="flex min-w-0">
                        {withVideos ? (
                            <Badge
                                variant={variant}
                                render={<Link to={memberPath(group.artistName, group.memberName)} />}
                            >
                                {label}
                            </Badge>
                        ) : (
                            <Badge variant={variant}>{label}</Badge>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
