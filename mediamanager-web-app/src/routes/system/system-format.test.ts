import { describe, expect, it } from "vitest";
import { deviceKind, formatBytes, formatUptime, freePercent, freeSpaceClassName, freeSpaceLabel, temperatureClassName } from "./system-format";

describe("formatBytes", () => {
    it("counts in steps of 1024", () => {
        expect(formatBytes(512)).toBe("512 B");
        expect(formatBytes(1536)).toBe("1.5 KB");
        expect(formatBytes(6.5 * 1024 ** 2)).toBe("6.5 MB");
        expect(formatBytes(40 * 1024 ** 3)).toBe("40 GB");
    });
});

describe("formatUptime", () => {
    it("names the two largest units", () => {
        expect(formatUptime(12 * 86_400 + 5 * 3600 + 120)).toBe("12 days, 5 hours");
        expect(formatUptime(86_400 + 3600)).toBe("1 day, 1 hour");
        expect(formatUptime(3 * 3600 + 20 * 60)).toBe("3 hours, 20 minutes");
        expect(formatUptime(59)).toBe("0 minutes");
    });
});

describe("free space", () => {
    it("says how much of the disk is free", () => {
        expect(freeSpaceLabel(40 * 1024 ** 3, 64 * 1024 ** 3)).toBe("40 GB free of 64 GB");
        expect(freePercent(40, 64)).toBe(63);
        expect(freePercent(0, 0)).toBe(0);
    });

    it("turns amber below 20 % and red below 10 %", () => {
        expect(freeSpaceClassName(20, 100)).toBe("text-success");
        expect(freeSpaceClassName(19, 100)).toBe("text-warning");
        expect(freeSpaceClassName(9, 100)).toBe("text-destructive");
    });
});

describe("temperatureClassName", () => {
    it("turns amber from 70 °C and red from 80 °C, where the Pi slows down", () => {
        expect(temperatureClassName(69.9)).toBe("text-success");
        expect(temperatureClassName(70)).toBe("text-warning");
        expect(temperatureClassName(80)).toBe("text-destructive");
    });
});

describe("deviceKind", () => {
    it("tells the kind of disk from a Linux device name", () => {
        expect(deviceKind("/dev/mmcblk0p2")).toBe("SD card");
        expect(deviceKind("/dev/nvme0n1p2")).toBe("NVMe SSD");
        expect(deviceKind("/dev/sda2")).toBe("USB drive");
        expect(deviceKind("C:\\")).toBeUndefined();
        expect(deviceKind("/dev/root")).toBeUndefined();
    });
});
