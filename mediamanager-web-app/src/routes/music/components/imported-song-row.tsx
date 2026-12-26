import { CirclePlay } from "lucide-react";
import { Link } from "react-router";
import type { ArtistWithMembersDto } from "@/api/artists";
import { MetaLine } from "@/components/common/meta-line";
import { roundedRowClassName } from "@/components/common/rounded-rows";
import { AlbumCover } from "@/components/music/album-cover";
import { TrackPerformers } from "@/components/music/track-performers";
import { TrackRatingSelect, type TrackRating } from "@/components/music/track-rating-select";
import { buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { useRateTrack } from "@/hooks/useAlbums";
import { youtubeMusicTrackUrl, type AlbumSong } from "@/lib/album";
import { albumPath } from "@/lib/slug";
import { cn } from "cn";

type ImportedSongRowProps = {
    song: AlbumSong;
    /** The album's saved artist: its page is part of the album's URL. */
    artist: ArtistWithMembersDto | undefined;
    /** Called before saving, so the list can keep the row after the song is rated. */
    onRate: (trackId: number) => void;
};

/** One song of the "Imported" list: cover, title, artist and album, rating and play. */
export function ImportedSongRow({ song, artist, onRate }: ImportedSongRowProps) {
    const { track, album } = song;
    // One mutation per row, so an error shows at its song and the other rows stay usable.
    const rateMutation = useRateTrack();

    function rate(rating: TrackRating) {
        onRate(track.id);
        rateMutation.mutate({ albumId: album.id, trackId: track.id, ...rating });
    }

    let albumTitle = <span>{album.title}</span>;
    if (artist) {
        albumTitle = (
            <Link
                to={albumPath(artist.name, album.releaseYear, album.id)}
                className="min-w-0 break-words hover:text-foreground hover:underline"
            >
                {album.title}
            </Link>
        );
    }

    return (
        <li className={cn("p-2 transition-colors hover:bg-muted/50", roundedRowClassName)}>
            <div className="flex items-center gap-2 sm:gap-3">
                {/* On a phone the title needs the room more than the cover. */}
                <span className="hidden sm:block">
                    <AlbumCover coverUrl={album.coverUrl} title={album.title} className="size-12" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold leading-snug">{track.title}</span>
                    <span className="mt-1 block">
                        <MetaLine
                            items={[
                                <TrackPerformers key="artist" title={track.title} album={album} />,
                                <span key="album" className="min-w-0 break-words">{albumTitle}</span>,
                            ]}
                        />
                    </span>
                </span>
                <TrackRatingSelect track={track} disabled={rateMutation.isPending} onChange={rate} />
                <a
                    href={youtubeMusicTrackUrl(track.videoId, album.youtubePlaylistId)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Play ${track.title} on YouTube Music`}
                    title="Play on YouTube Music"
                    className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "shrink-0")}
                >
                    <CirclePlay />
                </a>
            </div>
            <FieldError>{rateMutation.error?.message}</FieldError>
        </li>
    );
}
