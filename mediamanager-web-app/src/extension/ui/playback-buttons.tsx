import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** What a highlight or scene row needs to control the video. */
export type Playback = {
    playing: boolean;
    play: () => void;
    pause: () => void;
};

type PlaybackButtonsProps = {
    /** What plays from the start, e.g. "09:25–09:50" or "scene". */
    name: string;
    onReplay: () => void;
    playback: Playback;
};

/**
 * Restart plays the highlight or scene from its start; the second button
 * pauses the video or plays on from where it is, like YouTube's play button.
 */
export function PlaybackButtons({ name, onReplay, playback }: PlaybackButtonsProps) {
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
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Play ${name} from the start`} onClick={onReplay}>
                <RotateCcw />
            </Button>
            {toggle}
        </>
    );
}
