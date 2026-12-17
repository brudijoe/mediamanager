import { useLocation, useNavigate, useOutletContext } from "react-router";
import { Construction } from "lucide-react";
import type { ArtistDto, ArtistWithMembersDto } from "@/api/artists";
import { DetailRow, FactsCard } from "@/components/common/detail-card";
import { EditIconButton } from "@/components/common/edit-icon-button";
import { EmptyState } from "@/components/common/empty-state";
import { ProfileLayout } from "@/components/layout/profile-layout";
import { Badge } from "@/components/ui/badge";
import { ARTIST_GENDER_ITEMS } from "@/lib/artist-gender";
import { ARTIST_TYPE_ITEMS } from "@/lib/artist-type";
import { formatGermanDate } from "@/lib/format-date";
import { artistPath, slugify } from "@/lib/slug";
import { DialogArtist } from "../dialog-artist";
import { artistBreadcrumbParents } from "./artist-breadcrumb";
import { ArtistSectionHeader } from "./artist-section-header";

/**
 * "/artists/:artist/details": the facts of the artist, with "Edit artist" at the bottom right.
 * The artist page itself only shows tiles; the one with the name and picture leads here, so
 * this page does not repeat them.
 */
// ArtistDetailLayout already handles a missing artist, so `artist` is always set here.
export function ArtistDetailsPage() {
    const artist = useOutletContext<ArtistWithMembersDto>();
    const location = useLocation();
    const navigate = useNavigate();

    // The URL is built from the name, so a rename would otherwise lead to "Artist not found".
    function followRenamedArtist(saved: ArtistDto) {
        if (slugify(saved.name) !== slugify(artist.name)) {
            navigate(artistPath(saved.name, "details") + location.search, { replace: true });
        }
    }

    const typeLabel = ARTIST_TYPE_ITEMS.find((item) => item.value === artist.type)?.label ?? artist.type;
    const genderLabel = ARTIST_GENDER_ITEMS.find((item) => item.value === artist.gender)?.label ?? artist.gender;
    let status = <Badge>Active</Badge>;
    if (artist.status === "disbanded") {
        status = <Badge variant="secondary">Disbanded</Badge>;
    }

    return (
        <div className="space-y-6">
            <ArtistSectionHeader parents={artistBreadcrumbParents(artist.name)} current="Details" title={`${artist.name} details`} />
            {/* The 320px profile column, like a member's; the space right of it is still a placeholder. */}
            <ProfileLayout
                profile={
                    // Artists are never deleted (ADR 0003), so there is no trash icon.
                    <FactsCard actions={<DialogArtist artist={artist} onSaved={followRenamedArtist} trigger={<EditIconButton thing="artist" />} />}>
                        <DetailRow label="Debut">{artist.debutDate ? formatGermanDate(artist.debutDate) : "—"}</DetailRow>
                        <DetailRow label="Type">{typeLabel}</DetailRow>
                        <DetailRow label="Gender">{genderLabel}</DetailRow>
                        <DetailRow label="Status">{status}</DetailRow>
                    </FactsCard>
                }
            >
                <EmptyState icon={Construction} title="Under construction" />
            </ProfileLayout>
        </div>
    );
}
