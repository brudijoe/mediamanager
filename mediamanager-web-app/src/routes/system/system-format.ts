import { formatDuration } from "date-fns";

const units = ["B", "KB", "MB", "GB", "TB"];

const sizeFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** "512 B", "6.5 MB", "40 GB": counted in steps of 1024, like the Pi's own `df -h`. */
export function formatBytes(bytes: number): string {
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit += 1;
    }
    return `${sizeFormat.format(value)} ${units[unit]}`;
}

/** "12 days, 5 hours", "3 hours, 20 minutes", "4 minutes": the two largest units are enough. */
export function formatUptime(seconds: number): string {
    const duration = {
        days: Math.floor(seconds / 86_400),
        hours: Math.floor((seconds % 86_400) / 3600),
        minutes: Math.floor((seconds % 3600) / 60),
    };
    let units: Array<keyof typeof duration> = ["minutes"];
    if (duration.days > 0) {
        units = ["days", "hours"];
    } else if (duration.hours > 0) {
        units = ["hours", "minutes"];
    }
    // zero: "1 day, 0 hours" instead of only "1 day", so the line keeps its two parts.
    return formatDuration(duration, { format: units, delimiter: ", ", zero: true });
}

/** "40 GB free of 64 GB": the info line of the Storage card. */
export function freeSpaceLabel(freeBytes: number, totalBytes: number): string {
    return `${formatBytes(freeBytes)} free of ${formatBytes(totalBytes)}`;
}

/** The free share in whole percent, e.g. 63. */
export function freePercent(freeBytes: number, totalBytes: number): number {
    if (totalBytes === 0) {
        return 0;
    }
    return Math.round((freeBytes / totalBytes) * 100);
}

/**
 * Traffic light for the free space: red below 10 %, amber below 20 %. A full disk stops the
 * database and the pictures, so it should stand out well before it happens.
 */
export function freeSpaceClassName(freeBytes: number, totalBytes: number): string {
    const percent = freePercent(freeBytes, totalBytes);
    if (percent < 10) {
        return "text-destructive";
    }
    if (percent < 20) {
        return "text-warning";
    }
    return "text-success";
}

/**
 * Traffic light for the CPU temperature: a Raspberry Pi slows itself down from 80 °C,
 * so amber from 70 °C warns before that.
 */
export function temperatureClassName(celsius: number): string {
    if (celsius >= 80) {
        return "text-destructive";
    }
    if (celsius >= 70) {
        return "text-warning";
    }
    return "text-success";
}

/** "48.3 °C". */
export function formatTemperature(celsius: number): string {
    return `${celsius.toFixed(1)} °C`;
}

/** "1 picture", "120 pictures". */
export function pictureCountLabel(count: number): string {
    if (count === 1) {
        return "1 picture";
    }
    return `${count} pictures`;
}

/**
 * What kind of disk a Linux device name stands for, e.g. "SD card" for "/dev/mmcblk0p2", or
 * undefined when the name does not tell (a Windows drive, "/dev/root").
 */
export function deviceKind(device: string): string | undefined {
    if (device.startsWith("/dev/mmcblk")) {
        return "SD card";
    }
    if (device.startsWith("/dev/nvme")) {
        return "NVMe SSD";
    }
    if (device.startsWith("/dev/sd")) {
        return "USB drive";
    }
    return undefined;
}
