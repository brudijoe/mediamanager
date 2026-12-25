import { Network, Users } from "lucide-react";
import type { ArtistWithMembersDto } from "@/api/artists";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/empty-state";
import { MetaLine } from "@/components/common/meta-line";
import { ProfilePicture } from "@/components/common/profile-picture";
import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { artistPath } from "@/lib/slug";
import { officialChannelImageFile } from "@/lib/youtube-channel-type";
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
        <SectionCardGrid label="Related artists">
            {relatedArtists.map(({ artist: related, sharedMemberNames }) => (
                <SectionCard
                    key={related.id}
                    to={artistPath(related.name)}
                    picture={<ProfilePicture imageFile={officialChannelImageFile(related)} name={related.name} placeholderIcon={Users} className="size-16" />}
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
