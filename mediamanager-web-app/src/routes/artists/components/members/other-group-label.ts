import type { OtherGroupDto } from "@/api/artists";

/** A group the idol left, or one that disbanded. */
export function isPastGroup(group: OtherGroupDto): boolean {
    return group.memberStatus === "former" || group.artistStatus === "disbanded";
}

/** "ex IZ*ONE" for a past group, otherwise just the group name. */
export function getOtherGroupLabel(group: OtherGroupDto): string {
    if (isPastGroup(group)) {
        return `ex ${group.artistName}`;
    }
    return group.artistName;
}
