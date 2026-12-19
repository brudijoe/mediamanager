import { useSyncExternalStore } from "react";
import type { Player } from "./player";

/** Whether the video plays now; follows YouTube's own controls too. */
export function usePlaying(player: Player): boolean {
    return useSyncExternalStore(player.subscribe, () => !player.isPaused());
}
