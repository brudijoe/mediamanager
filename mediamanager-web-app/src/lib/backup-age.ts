import { differenceInHours, formatDistanceStrict } from "date-fns";

/**
 * How old the last backup is (ADR 0030). The PC makes one at its first logon of a day, so a day
 * without the PC is normal: "overdue" after 2 days, "longOverdue" after a week. "none" before
 * the PC reported its first one (development, or MEDIAMANAGER_URL not set yet).
 */
export type BackupAge = "none" | "recent" | "overdue" | "longOverdue";

export function getBackupAge(lastBackupAt: string | null | undefined, now: Date): BackupAge {
    if (!lastBackupAt) {
        return "none";
    }
    const hours = differenceInHours(now, new Date(lastBackupAt));
    if (hours > 7 * 24) {
        return "longOverdue";
    }
    if (hours > 2 * 24) {
        return "overdue";
    }
    return "recent";
}

/** The traffic light's text color for a backup's age. */
export const backupAgeClassNames: Record<BackupAge, string> = {
    none: "text-destructive",
    recent: "text-success",
    overdue: "text-warning",
    longOverdue: "text-destructive",
};

/** "30 seconds ago", "3 hours ago", "2 days ago": whole units, rounded down, so "2 days" means at least 48 hours. */
export function formatAge(date: Date, now: Date): string {
    return formatDistanceStrict(date, now, { addSuffix: true, roundingMethod: "floor" });
}
