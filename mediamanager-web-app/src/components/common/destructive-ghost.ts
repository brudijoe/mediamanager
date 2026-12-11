/**
 * Red ghost look for buttons that *start* a delete (e.g. the trash icon in a list), used with
 * `variant="ghost"`. They stay quiet until hovered, so lists with one per row don't look alarming.
 * The confirm button inside the dialog uses `variant="destructive"` instead.
 */
export const destructiveGhostClassName =
    "text-destructive hover:bg-destructive/10 hover:text-destructive";
