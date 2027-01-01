import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { memberItem, type VideoMember } from "./member-item";

type HighlightMembersProps = {
    members: VideoMember[];
    /** Artist of the video, used for members without their own group name. */
    videoArtistName: string | null;
};

/** Members of a highlight as badges that link to their member page. */
export function HighlightMembers({ members, videoArtistName }: HighlightMembersProps) {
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
