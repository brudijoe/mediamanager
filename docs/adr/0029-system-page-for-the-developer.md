# 0029: A System page for the developer

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

The pictures of members, channels and highlights are kept on the Pi
([0011](./0011-stored-member-and-channel-pictures.md),
[0027](./0027-highlight-pictures-from-the-video.md)), and every new highlight
adds one. How full the disk is, how much the pictures and the database take,
or how hot the Pi runs could only be checked by logging in to the Pi.

The header already had two entries that help only the developer: "Coverage"
(a page) and "System status" (a dialog). More facts of that kind (storage, the
Pi, the number of tests) would each need a place of their own.

## Decision

- **One entry, "System" (`/system`),** replaces "Coverage" and "System status"
  in the header and the mobile menu. The status dot sits next to its label,
  so the traffic light stays visible on every page.
- **The page is built like an artist's page:** one `SectionCard` per part with
  an info line and a color of its own, each opening a page of its own with the breadcrumb
  `System › …`:
  - **Status** (`/system/status`): the former dialog, plus the commit the
    backend image was built from (`APP_COMMIT`, set by `docker-images.yml`),
    so it shows whether the Pi runs the latest code.
  - **Storage** (`/system/storage`): free disk space as a traffic light
    (amber below 20 %, red below 10 %) and which disk that is (device such as
    `/dev/sda2` with its kind, filesystem, the volume's folder on the Pi, read
    from `/proc/self/mountinfo`), the pictures per folder and those no row
    uses any more, and the database with its tables. The three cards stand
    below each other on every screen.
  - **Raspberry Pi** (`/system/raspberry-pi`): CPU temperature (amber from
    70 °C, red from 80 °C, where the Pi slows down), memory, load, uptime.
  - **Coverage** (`/system/coverage`, old `/coverage` links are sent there).
  - **Tests** (`/system/tests`): how many tests ran per week, counted by
    `coverage-history.yml` together with the coverage.
- **Read from inside the backend container (`GET /system`),** no change on
  the Pi: the images folder is a volume on the Pi's disk (`statfs`), Node
  reports the host's memory, load and uptime, and the temperature comes from
  `/sys/class/thermal`. The commit is part of `GET /health` instead, so the
  status page shows it while the database is down.
- **No Docker socket in the backend:** it would give the backend root on the
  Pi only to read container facts.

## Consequences

- The disk and the pictures can be checked from the phone in two taps.
- The disk's label (e.g. "SSD_Backup") is not visible in the container
  (`/dev/disk/by-label` is missing there); the device name has to do.
- Facts that only the host knows (the time of the last backup, undervoltage
  from `vcgencmd`) need a change in the homelab repo: a file the host writes
  into a folder the backend can read. That is left for later.
- The page shows the moment it was opened; there is no history of the disk
  yet. A daily snapshot could show how fast it fills up, once it is needed.
- The weekly history gains test counts from 2026-W52 on; older weeks have
  none.
