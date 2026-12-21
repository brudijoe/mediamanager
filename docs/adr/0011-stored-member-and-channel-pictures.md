# 0011: Member and channel pictures are stored on the Pi

- **Status:** Accepted; highlight pictures added by [0027](./0027-highlight-pictures-from-the-video.md)
- **Date:** 2026-12-15

## Context

Members and YouTube channels get a picture, like videos (thumbnail) and
albums (cover). There are two ways to show a picture:

- **Load it from its source every time.** Nothing to store, but the picture
  disappears when the source changes or goes offline. Channel pictures change
  their address when the channel uploads a new one, and member pictures come
  from fan pages such as kprofiles, which can block embedding or replace files.
- **Download it once and keep it.** Survives the source, but needs a place on
  the Pi, a backup, and a restore.

Estimated size: members and channels need well under 100 MB even with 1,000
members; video thumbnails would be the largest part (several hundred MB).

## Decision

- **Members and channels:** the backend downloads the picture once and keeps
  it as a file in a Docker volume (`mediamanager-images`, `IMAGES_DIR`). The
  database only stores the file name (`imageFile`) and, for members, the link
  it came from (`imageSourceUrl`).
  - Members: a "Picture link" field in the member dialog. The same link is not
    downloaded again; an empty field removes the picture.
  - Channels: the picture comes from the YouTube Data API on every save, so
    "Save channel" also picks up a new picture.
- Every picture gets a new random file name, so the browser may cache it
  forever, and a database restore always finds its files.
- Only JPEG, PNG, WebP and GIF up to 5 MB are kept, checked by their first
  bytes. Pictures are stored as downloaded, without resizing: the amount is
  small, and a native image library on the Pi is not worth it.
- **Video thumbnails and album covers** still load from YouTube. Their
  addresses are stable, and storing them would make the folder much larger.
- **Backup:** the daily backup adds new pictures to one `images` folder next
  to the dumps. The folder only grows, so the daily dump stays as small as
  before. The backup key may run one command on the Pi
  (`/usr/local/bin/mediamanager-backup`) that sends either the dump or the
  pictures.

## Consequences

- Pictures keep working when the source page is gone, and in the home network
  without internet.
- Channels saved before this change have no picture until they are saved once.
- Deploy, backup and restore have one more part to keep in mind (the volume
  and the `images` folder).
- Storing video thumbnails later can reuse the same code (`src/lib/images.ts`).
