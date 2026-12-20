import { useSyncExternalStore } from "react";
import type { Player } from "./player";

/** Whether the video plays now; follows YouTube's own controls too. */
export function usePlaying(player: Player): boolean {
    return useSyncExternalStore(player.subscribe, () => !player.isPaused());
}

/**
 * Where the video stands, in whole seconds. Only while `active`: otherwise it
 * stays 0, so the overlay does not render again four times a second for nothing.
 */
export function usePlayingTime(player: Player, active: boolean): number {
    return useSyncExternalStore(player.subscribe, () => {
        if (!active) {
            return 0;
        }
        return Math.floor(player.currentTime());
    });
}
