# 0027: A highlight gets a picture from its own scene

- **Status:** Accepted; "no picture possible" added by [0028](./0028-video-remembers-when-no-picture-is-possible.md)
- **Date:** 2026-12-21

## Context

A highlight row shows the YouTube thumbnail of its video. A video with five
highlights shows the same picture five times, and the artist's and member's
highlight lists (sorted by rating across all videos) can only be told apart
by their titles and times. A picture of the scene itself would show at a
glance which moment it is.

Ways to get such a picture:

- **YouTube's storyboard** (the small previews above the timeline): about
  160×90 pixels, and their addresses are not public, so they break easily.
- **YouTube's fixed pictures** (`hq1.jpg` to `hq3.jpg`): taken at 25, 50 and
  75 % of the video, not at the scene.
- **Download the video on the Pi** and cut out a frame (`yt-dlp` and
  `ffmpeg`): too heavy for the Pi, many downloads, and YouTube may block them.
- **Take the frame in the extension:** scenes are marked in YouTube's player
  ([0014](./0014-highlights-are-scenes-from-a-browser-extension.md)), so the
  extension already has the video at the right moment. A trial on
  2026-12-21 drew YouTube's `<video>` (a `blob:` source fed by Media Source
  Extensions, no DRM) onto a canvas without a `SecurityError`: a real frame
  at the chosen time, about 24 KB as a 640×360 WebP.

[0011](./0011-stored-member-and-channel-pictures.md) keeps video thumbnails on
YouTube, because storing them would take several hundred MB. Highlight
pictures are smaller and exist nowhere else, so they can only be kept on the
Pi.

## Decision

- **The extension takes the picture.** When a scene starts, it draws the
  current frame of `video.html5-main-video` onto a canvas. The scene and
  highlight fields get a button "Use current frame", because the first frame
  of a scene is often a cut or a blur; it replaces the picture with the frame
  shown now. This also gives older highlights a picture.
- **Size and format:** 640×360 (16:9, cropped like `object-cover`, so
  vertical videos fill it too), WebP at quality 0.8, about 25 KB.
- **No picture** when the frame cannot be read (DRM, a `SecurityError`, no
  decoded frame yet) or while an ad plays (`ad-showing` on the player): the
  frame would show the ad. The scene is kept without a picture; the user can
  take one later with the button.
- **Until it is sent** the picture stays in the scene's draft in
  `chrome.storage.local`, so a reload loses nothing. The extension asks for
  `unlimitedStorage`: the default 10 MB would fill up with a few hundred
  pictures in unsent drafts.
- **Sending:** the highlight is saved first, as before; then its picture is
  sent to its own endpoint (`PUT /videos/{id}/highlights/{highlightId}/image`)
  as a base64 WebP in a JSON body, because messages between the content script
  and the background carry only JSON. A picture that fails does not lose the
  highlight.
- **Storing:** the backend keeps the picture with `src/lib/images.ts` as a
  third kind, `highlights`, in the same volume, with a random file name and
  the same check of the first bytes. `video_highlights` gets a nullable
  `imageFile`. A new picture removes the old file, and so does deleting the
  highlight or its video.
- **Showing:** wherever a highlight shows a picture, it uses its own and falls
  back to the video's thumbnail. Highlights saved in the app, and those saved
  before this change, keep the video's thumbnail until a picture is taken.

## Consequences

- Highlight lists show the scene, not five copies of the video's thumbnail.
- About 25 KB per highlight: 2,000 highlights take about 50 MB on the Pi.
  The daily backup already copies the whole `images` folder, so it includes
  them.
- Deleting a video removes its highlights by `ON DELETE CASCADE` in the
  database; their files must be removed in the code, or they stay in the
  folder.
- The extension needs a new permission (`unlimitedStorage`) and a rebuild
  together with the backend update.
- The capture depends on YouTube's player element and its `ad-showing` class,
  like the timeline markers depend on YouTube's page.
- Pictures are taken only on the desktop, in the extension; the app cannot
  take one, because it does not play the video.
