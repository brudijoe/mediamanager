import { Network, Users } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { artistPath } from "@/lib/slug";

type RelatedArtistsProps = {
    artist: ArtistWithMembersDto;
    allArtists: ArtistWithMembersDto[];
};

/** "2024" from "2024-05-31", or null when the debut date is unknown. */
function getDebutYear(artist: ArtistWithMembersDto): string | null {
    if (!artist.debutDate) {
        return null;
    }
    return artist.debutDate.slice(0, 4);
}

/** Related artists: groups and solo artists that share members, e.g. ARTMS for LOONA. */
export function RelatedArtists({ artist, allArtists }: RelatedArtistsProps) {
    // The backend decides who is related and in which order (ADR 0055); name and picture are in the loaded list.
    const relatedArtists = artist.relatedArtists.flatMap(({ artistId, sharedMemberNames }) => {
        const related = allArtists.find((item) => item.id === artistId);
        return related ? [{ related, sharedMemberNames }] : [];
    });

    if (relatedArtists.length === 0) {
        return <EmptyState icon={Network} color="related" title="No related artists" />;
    }

    return (
        <SectionCardGrid label="Related artists">
            {relatedArtists.map(({ related, sharedMemberNames }) => (
                <SectionCard
                    key={related.id}
                    to={artistPath(related.name)}
                    picture={<ProfilePicture imageFile={related.imageFile} name={related.name} placeholderIcon={Users} className="size-16" />}
                    label={related.name}
                    meta={
                        <MetaLine
                            items={[
                                getDebutYear(related),
                                sharedMemberNames.join(", "),
                            ]}
                        />
                    }
                >
                    {related.status === "disbanded" && <Badge variant="secondary">Disbanded</Badge>}
                </SectionCard>
            ))}
        </SectionCardGrid>
    );
}
