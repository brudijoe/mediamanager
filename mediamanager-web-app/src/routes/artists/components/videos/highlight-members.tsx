import { Link, useParams } from "react-router";
import { Badge } from "@/components/ui/badge";
import { memberPath } from "@/lib/slug";
import { memberItem, type VideoMember } from "./member-item";

type HighlightMembersProps = {
    members: VideoMember[];
    /** Artist of the video, used for members without their own group name. */
    videoArtistName: string | null;
};

/** Path of the member page that is open right now, or null on other pages. */
function useCurrentMemberPath() {
    const { artistSlug, memberSlug } = useParams<{ artistSlug: string; memberSlug: string }>();
    if (!artistSlug || !memberSlug) {
        return null;
    }
    // Slugs stay the same when slugified again, so this matches memberPath(name, name).
    return memberPath(artistSlug, memberSlug);
}

/** Members of a highlight as badges that link to their member page. */
export function HighlightMembers({ members, videoArtistName }: HighlightMembersProps) {
    const currentMemberPath = useCurrentMemberPath();

    if (members.length === 0) {
        return <span>—</span>;
    }

    return (
        <div className="flex min-w-0 flex-wrap gap-1">
            {members.map((member) => {
                const item = memberItem(member, videoArtistName);

                if (item.to === null) {
                    return (
                        <Badge key={member.id} variant="outline" className="max-w-full truncate">
                            {item.label}
                        </Badge>
                    );
                }

                // A link to the page the user is already on would do nothing,
                // so that member is shown grayed out instead.
                if (item.to === currentMemberPath) {
                    return (
                        <Badge
                            key={member.id}
                            variant="outline"
                            className="max-w-full truncate text-muted-foreground"
                            aria-current="page"
                        >
                            {item.label}
                        </Badge>
                    );
                }

                return (
                    <Badge
                        key={member.id}
                        variant="outline"
                        className="max-w-full truncate"
                        render={<Link to={item.to} />}
                    >
                        {item.label}
                    </Badge>
                );
            })}
        </div>
    );
}
