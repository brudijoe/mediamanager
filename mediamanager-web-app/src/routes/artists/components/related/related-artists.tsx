import { Link } from "react-router";
import { Network } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/common/empty-state";
import { artistPath } from "@/lib/slug";
import { getDebutYear, getRelatedArtists } from "./related-artists-data";

type RelatedArtistsProps = {
    artist: ArtistWithMembersDto;
    allArtists: ArtistWithMembersDto[];
};

/** Related artists: groups and solo artists that share members, e.g. ARTMS for LOONA. */
export function RelatedArtists({ artist, allArtists }: RelatedArtistsProps) {
    const relatedArtists = getRelatedArtists(artist, allArtists);

    if (relatedArtists.length === 0) {
        return <EmptyState icon={Network} color="related" title="No related artists" />;
    }

    return (
        <ul className="grid gap-3" aria-label="Related artists">
            {relatedArtists.map(({ artist: related, sharedMemberNames }) => (
                <li key={related.id}>
                    <Card className="p-0">
                        <Link
                            to={artistPath(related.name)}
                            className="flex min-w-0 gap-3 rounded-xl p-4 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                            <span className="w-10 shrink-0 text-muted-foreground tabular-nums">
                                {getDebutYear(related) ?? "–"}
                            </span>
                            <span className="min-w-0 space-y-1">
                                <span className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold break-words">{related.name}</span>
                                    {related.status === "disbanded" && <Badge variant="secondary">Disbanded</Badge>}
                                </span>
                                <span className="block text-sm break-words text-muted-foreground">
                                    {sharedMemberNames.join(", ")}
                                </span>
                            </span>
                        </Link>
                    </Card>
                </li>
            ))}
        </ul>
    );
}
