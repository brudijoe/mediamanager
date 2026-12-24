import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { artistSearchPath, keywordPath } from "@/lib/slug";

type KeywordBadgesProps = {
    /** Null for a video without an artist: its keywords open the keyword's own page. */
    artistName: string | null;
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
                    render={<Link to={artistName ? artistSearchPath(artistName, "videos", keyword) : keywordPath(keyword)} />}
                >
                    {keyword}
                </Badge>
            ))}
        </div>
    );
}
