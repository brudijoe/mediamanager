import { Pause, Play, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatYouTubeTimestamp } from "@/lib/youtube-timestamp";

/** What one highlight or scene row needs to control the video. */
export type Playback = {
    /** This row's part plays now; other rows keep showing "Play". */
    playing: boolean;
    /** Where the video stands while this row's part is the current one, else null. */
    position: number | null;
    /** Plays on inside the part, or from its start when it is not the current one. */
    play: () => void;
    pause: () => void;
    /** Plays the part from its start. */
    replay: () => void;
};

type PlaybackButtonsProps = {
    /** What plays from the start, e.g. "09:25–09:50" or "scene". */
    name: string;
    playback: Playback;
};

/**
 * Restart plays the highlight or scene from its start; the second button
 * pauses the video or plays on, like YouTube's play button, but only the row
 * that plays shows "Pause".
 */
export function PlaybackButtons({ name, playback }: PlaybackButtonsProps) {
    let toggle = (
        <Button type="button" size="icon-sm" variant="ghost" aria-label="Play video" onClick={playback.play}>
            <Play />
        </Button>
    );
    if (playback.playing) {
        toggle = (
            <Button type="button" size="icon-sm" variant="ghost" aria-label="Pause video" onClick={playback.pause}>
                <Pause />
            </Button>
        );
    }
    return (
        <>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Play ${name} from the start`} onClick={playback.replay}>
                <RotateCcw />
            </Button>
            {toggle}
        </>
    );
}

type PlaybackProgressProps = {
    playback: Playback;
    /** The part's end; null while a scene has none yet. */
    end: number | null;
};

/**
 * Where the video stands in the part that plays, e.g. "09:30 / 09:50". A badge,
 * so it stands apart from the part's own time ("09:25–09:50") next to it.
 */
export function PlaybackProgress({ playback, end }: PlaybackProgressProps) {
    if (playback.position === null) {
        return null;
    }
    let text = formatYouTubeTimestamp(playback.position);
    if (end !== null) {
        text = `${text} / ${formatYouTubeTimestamp(end)}`;
    }
    return (
        <Badge variant="outline" className="font-mono tabular-nums">
            {text}
        </Badge>
    );
}
