import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { artistSearchPath } from "@/lib/slug";

type KeywordBadgesProps = {
    artistName: string;
    keywords: string[];
};

/** Keywords of a video. Each one opens the artist's videos searched for it. */
export function KeywordBadges({ artistName, keywords }: KeywordBadgesProps) {
    if (keywords.length === 0) {
        return <span>—</span>;
    }

    return (
        <div className="flex flex-wrap gap-1">
            {keywords.map((keyword) => (
                <Badge
                    key={keyword}
                    variant="secondary"
                    render={<Link to={artistSearchPath(artistName, "videos", keyword)} />}
                >
                    {keyword}
                </Badge>
            ))}
        </div>
    );
}
