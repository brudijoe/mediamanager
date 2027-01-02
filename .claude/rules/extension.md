---
paths:
  - "mediamanager-web-app/src/extension/**"
---

# The Chrome extension

- `src/extension/` – the Chrome extension "Mediamanager for YouTube" (ADR 0014, 0017, 0020, 0021, 0022): buttons right of YouTube's time display start and
  end a scene and open an overlay in the player to edit the video's details
  (same rules as the app's details dialog, `src/lib/video-details.ts`), fill
  in the scenes and send them as highlights. While watching, the overlay is
  one line: "Video" and "Highlights" are buttons in its
  header that open one panel at a time; keep it low. The details of
  a video, a scene and an edited highlight are one row of buttons
  (`DetailButton`) that opens one of them at a time (`DetailContents`), all as
  high as the highest one, so the overlay does not jump between them. The artist search
  shows only while the artist is unknown: a video not saved yet, or one whose channel belongs to
  no single artist (`findVideoArtistId`, shared with the app's dialog). A new
  scene starts with its members open, an edited highlight with all closed;
  its first row is the heading "Duration", the hint about jumping (or what is
  wrong with the times), "Cancel" and "Save highlight". It is see-through
  unless under the mouse or while typing (`:focus-visible`, so a clicked
  Play button does not keep it solid); the button between the grip and close
  keeps it solid. It lives in the web app to share its
  shadcn components, theme (`src/theme.css`) and API types. The overlay is
  a shadow root inside YouTube's player: no popups there (Select, Combobox,
  Dialog would open outside it and outside fullscreen), so choices are
  buttons. `shadow-css.ts` adapts the Tailwind CSS (YouTube's root font is
  10px). The content script reaches the API only through the background
  (`lib/forward.ts`). App and extension stay in step through the server
  (ADR 0016): after every successful write the backend sends a message over
  the WebSocket `GET /events` (`announceChanges` in `lib/live-updates.ts`);
  the app reloads its data (`useLiveUpdates`), the extension's background
  (`lib/live-connection.ts`, ping every 20 s) tells the YouTube tabs and the
  overlay reloads. Not through the browser: Chrome hid the address of the
  Mediamanager tab from the extension. The overlay loads and saves with
  TanStack Query like the app, with one `QueryClient` for the YouTube
  page (`lib/query-client.ts`: no retries, reloaded only by the server's
  message, also while no overlay is shown). Tests use a fake backend (`testing/fake-backend.ts`)
  instead of MSW, because the extension talks to the background, not to
  `fetch`; it answers with copies, like Chrome's messages, and the tests
  render with `renderOverlay` (the page's query setup, a client per test). Build with `npm run build:extension` into `dist-extension/`.
  Its version is counted from the commits at build time
  (`scripts/extension-version.mjs`, 1.0.0 at the commit that added it; a
  commit touching a file of its bundles raises it by type: `feat` minor,
  `!` major, else patch), so never set `version` in `manifest.json` by
  hand; the commit type of an extension change decides its version.
