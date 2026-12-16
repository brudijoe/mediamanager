import { DetailRow } from "@/components/common/detail-card";
import { RatingBadge } from "@/components/common/rating-badge";
import { Badge } from "@/components/ui/badge";
import {
    albumStatusLabels,
    countDoneTracks,
    countSkippedTracks,
    formatReleaseDate,
    joinWithDots,
    releaseTypeLabels,
    skippedSongsLabel,
} from "@/lib/album";
import { formatTotalDuration } from "@/lib/format-duration";
import type { AlbumDto } from "@/types/types";

/** "4/5 songs · 1 song skipped": skipped songs count as done. */
function ratedSongsText(album: AlbumDto): string {
    const skippedCount = countSkippedTracks(album.tracks);
    let skippedText = null;
    if (skippedCount > 0) {
        skippedText = skippedSongsLabel(skippedCount);
    }
    return joinWithDots([`${countDoneTracks(album.tracks)}/${album.tracks.length} songs`, skippedText]);
}

type AlbumFactRowsProps = {
    album: AlbumDto;
    /** Leave out where a status select already shows it, e.g. on the Listening card. */
    showStatus?: boolean;
    /** Only type, release date and song count, for the To-Listen cards, so they stay small. */
    short?: boolean;
};

/**
 * The facts of an album as DetailRows. The album page and the Listening card both use
 * them, so an album's facts read the same everywhere.
 */
export function AlbumFactRows({ album, showStatus = true, short = false }: AlbumFactRowsProps) {
    const basicRows = (
        <>
            <DetailRow label="Type">
                <Badge variant="secondary">{releaseTypeLabels[album.type]}</Badge>
            </DetailRow>
            {showStatus && <DetailRow label="Status">{albumStatusLabels[album.status]}</DetailRow>}
            <DetailRow label="Released">{formatReleaseDate(album)}</DetailRow>
            <DetailRow label="Songs">{album.trackCount}</DetailRow>
        </>
    );

    if (short) {
        return basicRows;
    }

    return (
        <>
            {basicRows}
            <DetailRow label="Length">{formatTotalDuration(album.totalDurationSeconds)}</DetailRow>
            <DetailRow label="Rating">
                {album.rating === null && "Not rated"}
                {album.rating !== null && <RatingBadge rating={album.rating} />}
            </DetailRow>
            <DetailRow label="Rated">{ratedSongsText(album)}</DetailRow>
        </>
    );
}
