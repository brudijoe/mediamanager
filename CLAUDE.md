# CLAUDE.md

Mediamanager saves YouTube videos and organizes them by artist. See
[README.md](./README.md) for the feature overview and setup.

## Project layout

- `mediamanager-backend/` – Hono + Drizzle (PostgreSQL) API. Contract lives in
  `openapi.yaml`. Request bodies are checked with a Zod schema through
  `jsonBody(schema, message)` from `src/lib/validation.ts`; read them with
  `context.req.valid('json')`, never with `context.req.json()`.
  Schema changes need a migration: change `src/db/schema.ts`, run
  `npm --prefix mediamanager-backend run db:generate`, check the data model
  (the `erDiagram` under "Database") in `README.md`, and commit the new
  `drizzle/` folder. The backend applies migrations at startup
  (`src/db/migrate.ts`); never edit a migration that is already committed.
- `mediamanager-web-app/` – React 19 + Vite + Tailwind v4 + shadcn (`base-nova`
  style, built on **Base UI**, not Radix). TanStack Query for server state,
  React Router for routing.
  - `src/components/ui/` – shadcn components. Do not hand-edit; add new ones
    with `npx shadcn@latest add <name>`. Check for drift with
    `npx shadcn add <name> --dry-run --diff`. Known exceptions:
    `checkbox.tsx` (minus icon for the indeterminate state, re-apply after
    an update) and `scroll-area.tsx` (registry's unused `React` import
    removed for the type check).
  - `src/routes/` – one folder per route; page-specific components live next to
    their page.
  - `src/pages/` – older components, still in use (video list/card). New code
    goes into `src/routes/`.
  - `src/api/generated/openapi.d.ts` – generated, never edit by hand.
  - `src/api/` – API functions call the backend through `api` from
    `src/api/client.ts` (openapi-fetch, typed from `openapi.yaml`, ADR 0031)
    and wrap the call in `request(…, "Failed to …")`, which throws `ApiError`.
    Never call `fetch` directly there.
  - `src/extension/` – the Chrome extension "Mediamanager for YouTube" (ADR 0014, 0017, 0020, 0021, 0022): buttons right of YouTube's time display start and
    end a scene and open an overlay in the player to edit the video's details
    (same rules as the app's details dialog, `src/lib/video-details.ts`), fill
    in the scenes and send them as highlights. While watching, the overlay is
    one line: "Video" and "Highlights" are buttons in its
    header that open one panel at a time; keep it low. The details of
    a video, a scene and an edited highlight are one row of buttons
    (`DetailButton`) that opens one of them at a time (`DetailContents`), all as
    high as the highest one, so the overlay does not jump between them. A new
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
- `docs/adr/` – architecture decision records (home network only, dark mode
  only, nothing deleted for artists/members, only unused keywords deleted, migrations, subtitle check source, subtitle
  schedule, deploy, music from YouTube Music, skipped songs, stored member and channel pictures, music video marker, subtitles only for Korean videos, highlights as scenes from a browser extension, live updates over a WebSocket, video details in the extension, watched videos need only artist and description, videos rated 1–10 or skipped, extension overlay out of the way of the video, overlay moves freely, extension version counted from the commits, description starts as the YouTube title, description optional, video takes over its only highlight's title, highlights rated 1–10 without skip, highlight pictures from the video, no picture possible for protected videos, System page for the developer, backups reported by the PC, typed API client from openapi.yaml, member channels linked to members, first watched and listened date saved, seen videos archived without an artist, entertainment channels rated by their videos, keywords belong to groups, Entertainment years by publication, one Tags page with keywords, topics and moments, rewatches and ratings from 6 to 10, contract end estimated from the debut, overall ratings from the backend, imported songs from the PC, artists saved only for their music, derived values from the backend, music-only artists shown with the others, videos find the artist's channel by its YouTube id, tag usage per kind from the backend, artists with members can be music only, artist counts from the backend, jumping picture after "Restart" fixed by an earlier start, related videos as a group, as little logic as possible in the frontend, new videos from subscriptions with rules per channel, daily subtitle check stops when throttled and reports its results). Read the matching record before changing what it covers;
  a changed decision gets a new record.
- `.claude/skills/code-check/` – the instruction for the code check, started by the
  user with `/code-check`, usually after a large feature. Its results and the
  suggestions that were turned down are in `docs/code-checks.md`.
- `scripts/deploy.sh` – started by `npm run deploy`; runs only the
  `mediamanager` part of the Ansible playbook from the homelab repo. Setting
  up a new Pi needs the full playbook (see the homelab README).
- `.github/workflows/ci.yml` – tests (with coverage minimums), lint, type check, knip, a check that
  `openapi.d.ts` matches `openapi.yaml`, and the end-to-end smoke test
  (`e2e/`: whole stack in Docker, checked with curl, no YouTube calls). Runs on pull requests and other
  branches; on `main` it is called by `docker-images.yml`.
- `.github/workflows/docker-images.yml` – runs `ci.yml` first, then builds
  the ARM64 Docker images on every push to `main` and pushes them to
  `ghcr.io`; the Pi only pulls them. Wait for this run to finish (green)
  before `npm run deploy`.
- `.github/workflows/coverage-history.yml` – every Sunday evening: runs
  `ci.yml` and commits the week's coverage to `main` (see "Coverage history").
- `scripts/backup/` – PowerShell scripts that download daily database dumps
  from the Pi and report each finished backup to the app
  (`POST /api/system/backups`, ADR 0030), shown on System › Backup and in
  the header's status dot. The restore to the Pi is a playbook in the homelab repo
  (`restore-mediamanager.yml`).

## Commands (from the repository root)

| Task | Command |
| --- | --- |
| Start backend + frontend | `npm run dev` |
| All tests | `npm test` |
| Frontend tests only | `npm --prefix mediamanager-web-app run test:run` |
| Frontend coverage report (HTML in `mediamanager-web-app/coverage/`) | `npm --prefix mediamanager-web-app run test:coverage` |
| Backend tests only | `npm --prefix mediamanager-backend test` |
| Backend coverage report (table in the terminal) | `npm --prefix mediamanager-backend run test:coverage` |
| End-to-end smoke test (Docker, Git Bash) | `bash e2e/smoke-test.sh` |
| Frontend lint | `npm --prefix mediamanager-web-app run lint` |
| Type check / build | `npm --prefix mediamanager-web-app run build` |
| Build the Chrome extension (into `mediamanager-web-app/dist-extension/`) | `npm --prefix mediamanager-web-app run build:extension` |
| Script tests (coverage helpers, extension version) | `node --test scripts/ mediamanager-web-app/scripts/` |
| Unused files/exports/dependencies | `npm run knip` (both) or `npm --prefix <package> run knip` |
| Regenerate API types | `npm run openapi:types` (after changing `openapi.yaml`) |
| Deploy to the Pi | `npm run deploy` (runs the homelab Ansible playbook in WSL Debian; the homelab repo must sit next to this one) |

## Rules

1. The code should be easy to understand, even for a junior developer.
   Prefer small components and plain `if` statements over clever one-liners
   or nested ternaries.
2. Code, identifiers, and comments are in English. Short comments are great.
   - Good comments explain **why** something was done, not **what** the code
     does.
3. When you implement something, run the tests, add tests for the new
   behavior, and verify they pass. Run lint and the type check as well.
   After deleting, moving, or renaming code, also run `npm run knip` so no
   dead code is left behind. Treat its findings as hints: check each one
   before deleting anything, and never run `knip --fix` blindly. Config lives
   in `knip.jsonc` in each package.
4. Frontend: always use what already exists, e.g. shadcn components from
   `src/components/ui/`. If something is missing and could be built with
   shadcn, **ask for permission first** before adding or building it.
   **New features complement the existing design:** first find the page that
   already shows the same kind of thing for the same task (an overview is short
   rows, not large cards) and use its layout, controls, icons and texts, then
   compare screenshots of both pages. No second look for something the app
   already shows.
5. Commit messages follow [COMMIT_CONVENTION.md](./COMMIT_CONVENTION.md)
   (scopes: `auth`, `api`, `ui`, `navigation`). Only commit when asked.
6. When the backend API changes, update `openapi.yaml`, regenerate the types,
   and keep frontend and backend in sync.
7. It is important to consider a simple mobile design. Build mobile-first
   (base classes for small screens, `sm:`/`md:` for larger ones), let long
   text wrap (`min-w-0`, `break-words`), and avoid layouts that need
   horizontal scrolling.
   - Use only Tailwind's standard breakpoints (`sm:` 640px, `md:` 768px,
     `lg:` 1024px, …). No custom breakpoints like `min-[434px]:` and no
     container queries (`@container`, `@md:`).
   - If something does not fit, change the layout at a standard breakpoint
     instead: e.g. fewer grid columns (two "Watching" videos sit side by side
     only from `2xl:`), shorter text on phones, or one combined button.
   - **Two target screens:** the app is used mainly on a phone (Moto g75,
     432px wide in the browser (measured, DPR 2.5), so one column, e.g. one artist card per
     row on `/artists`) and on a 4K desktop monitor at 200% scaling, which
     is 1920px wide in the browser (all breakpoints up to `2xl:` apply;
     the page content is capped at 1440px by `pageContainerClassName`; the
     empty margins left and right are intended, like on most large sites).
     Design and check these
     two first; they decide what a page looks like. Widths in between
     (tablets, small laptops) matter little: they only must not break (no
     overlap, no horizontal scrolling), they need not look polished.
   - **No design for 1280px:** the desktop layout starts at `lg:` (1024px), so check it there and at 1920px, and never
     use `xl:`. Only what has no room at 1024px waits for the large monitor (`2xl:`): two "Watching" videos side by
     side, a video's facts in two columns, and the rules of a subscription in one line instead of two.
   - Also check 320px (smallest phone) for overflow. Two-column grids make
     cards narrower than on a phone.
   - A picture next to text (cover, avatar beside facts) wraps by the room it
     has, not by a breakpoint: `flex flex-wrap` with a minimum width on the
     text (`flex-1 min-w-44`), like `DetailMediaCard`. A breakpoint like
     `sm:flex-row` stacks it on every phone, even where it would fit (480px),
     and keeps it side by side in a narrow column. This is not a custom
     breakpoint or container query; use breakpoints for the page layout
     (columns, header) as before.
8. **As little logic as possible in the frontend (ADR 0052).** The backend
   decides, the app shows. Before writing a rule in the app or the extension, ask:
   "Would another client need the same answer?" If yes, it belongs in the
   backend, with its test, and the API delivers the finished result.
   - **Backend:** what saved data means, who belongs together, counts, averages,
     matching, suggestions, the order when it has a meaning (e.g. episodes), and what else changes
     when something is saved.
   - **Frontend:** texts, colors, layout, what is open or typed, and searching,
     filtering, sorting or grouping the loaded list for display, by values the
     backend delivers.
   - A missing value is a reason to extend the API (rule 6), not to
     calculate it in the app. When touching old code that breaks this rule,
     say so and suggest moving it.
   - Check this before you call a feature done, not only when asked.

## Frontend design conventions

These keep the pages consistent. Follow them for new code and when touching
old code.

- **Colors:** use theme tokens only (`text-muted-foreground`, `bg-muted`,
  `text-destructive`, `text-primary`, …). No raw Tailwind palette colors like
  `text-blue-600` or `bg-green-100` – they ignore the theme.
  Status colors work like a traffic light: `text-success` (green, e.g.
  "available"/"online"), `text-warning` (amber, e.g. "check not possible"),
  `text-destructive` (red, e.g. "missing"/"offline" and delete actions).
  `bg-youtube` is only for YouTube-related UI such as the watch progress bar.
  **One color per kind of content**, the same everywhere (`SectionColor` from
  `@/components/common/section-color`, tokens `--section-*`): videos red,
  highlights yellow (the star), music teal, channels blue, members and
  artists violet, related artists pink, entertainment orange; videos, music and artists are the
  logo's colors. The System page's parts have their own hues, unused by the
  artist sections: status cyan, storage orange, backup mint, Raspberry Pi magenta,
  coverage lime, tests indigo. An icon in a circle takes the token for the icon and the
  same token at 15 % for the circle (`sectionIconClassNames`), so both always
  match: the section cards (`color` of `SectionCard`) and empty states
  (`color` of `EmptyState`). The header's main links color only their icon
  (`text-logo-*`); the active one sits on its color at 15 % with white text
  instead of the light `primary` block, on which the icon would fade, and highlights carry the yellow `Sparkles` (the
  "Highlights" heading on a video page). The extension's "Video" and
  "Highlights" buttons show the camera and the star uncolored, so the overlay
  over the video stays calm.
  Text stays uncolored, and statuses or keywords get no section color: green
  and red already mean the traffic light and the ratings.
  Ratings (videos, songs, album averages) are always a `RatingBadge` from
  `@/components/common/rating-badge`, also in info lines (`MetaLine` from
  `@/components/common/meta-line`): only the badge, no "Rating:" label (it
  carries `aria-label="Video rating 9"` for screen readers), always with the icon of what is rated
  (`kind`: camera, note or star, also where the page already says it), and always as the
  first item of the line ("[9] · 26:33 · 4 members · 2 highlights"), so the ratings
  of a list sit below each other.
  Each level has its own token, `--rating-10` (green) over `--rating-6`
  (yellow) to `--rating-1` (red); the level is the whole number below the
  rating (`getRatingLevel`), so 7.0 up to 7.99… is level 7.
  New colors go into `src/theme.css` as a token.
- **Dark mode only:** the app always runs in dark mode (`class="dark"` on
  `<html>` in `index.html`), and there will be no light mode. Color tokens
  live only in the `.dark` block of `src/theme.css`; `:root` holds only
  `--radius`.
- **Status labels / tags:** use `Badge` with its variants instead of
  hand-styled `<span>`s.
- **Members and tags** always look the same: a `Badge`, members
  `variant="outline"`, tags `variant="secondary"` (`MemberBadges`,
  `TagRows` on the video page). There are three kinds of tags (ADR 0038):
  "Topics" for Entertainment videos, "Moments" for their highlights, and
  "Keywords" for everything with an artist. The API calls each one a keyword
  with groups (ADR 0036); `lib/tag-groups.ts` holds the names and decides
  which fields a video or highlight gets (`tagFields`). App and extension
  show them with `TagFieldSets`. Choosing them (video and highlight
  dialogs, extension) uses the same badges as buttons with `ChoiceChips`
  from `@/components/common/choice-chips`; a chosen one is filled
  (`default`). The extension's status and the rating (`RatingChoice` from
  `@/components/common/rating-choice`: "Skip" and 6 to 10 (ADR 0039; songs keep
  1 to 10), a radio group
  whose options are badges, filled with the rating's color once chosen,
  Skip in gray; a second click takes the choice away) look the same. A
  skipped item shows a gray "Skipped" badge (`RatingBadge` with `skipped`). A video watched again
  shows how often right of the rating (`RewatchBadge`, ADR 0039): "1x" bronze,
  "2x" silver, from "3x" gold (`--medal-*`), with the `Repeat` icon; the first
  time is not counted. No checkbox lists for them. "Select all members" stays a
  checkbox and is locked while only some members are chosen, so one slip
  cannot replace them.
- **Badges for names lead somewhere:** on a detail page a name in a badge opens
  its page or search (member, keyword, other group, a video's channel with
  `ChannelBadge`). A name without a target is plain text, so nobody clicks in
  vain: a member's aliases ("Kim Min-jeong, 김민정", only for the search) and
  a video's channel that is not saved in the app. A long name wraps inside its
  badge (`WrappingBadge`). In a heading or a line of text the name is a
  `NameLink`, underlined under the mouse.
- **Channel types** (`YOUTUBE_CHANNEL_TYPE_ITEMS`): Official, Music (the artist
  on YouTube Music, ADR 0043, a `music.youtube.com` link, asked first by "Import
  releases"), Member and Fan. An artist's picture is that of its official, else
  its music channel (`imageFile`, chosen by the backend).
- **Types in info lines** (release type, channel type) are a plain
  `Badge variant="secondary"` without a "Type:" label ("[Album] ·
  11.10.2024", "[Official]"); the badge already reads as a category.
- **Keep it minimal:** the app is self-explanatory. No page descriptions
  ("Save and organize …") and no headings that repeat what the header
  navigation or the active tab already says, unless they add the count ("Artists 48").
- **Headings:** one `h1` per page. Videos and Music use
  `<h1 className="sr-only">` because the navigation shows the name. Artists and Entertainment
  show theirs with the number of cards (`ToolbarHeading`). Tags and System do the same, but also show their name as a
  breadcrumb, like the pages below them (on a phone they are only in the
  menu). `h2` = section (`text-xl font-semibold`), `h3` = card/sub-section
  (`text-lg font-semibold`).
- **Main action and filters:** put the search, filters and the
  main action in one row with `Toolbar` from `@/components/layout/toolbar`.
  Always the same order: on `/artists`, `/entertainment` and `/subscriptions` first the heading
  with its count (`ToolbarHeading`, "Artists 48", passed as `heading` of the search), then the
  search (a `ToolbarSearch` from `@/components/layout/toolbar-search`: it fills the row up to the
  buttons; from `lg:` it is as wide as a card, together with its heading; beside one its placeholder is
  only "Search"), then on the right
  at most **one** main action (`action`) and the "Filters" menu (`filters`)
  as the last item, so "Filters" is always in the same place. Its button is always `FiltersButton`: below `sm:` only the icon,
  like `AddButton`, so all of it fits in one row at 432px (at 320px it may wrap).
  The app has no tabs: a part of a page that needs its own list gets its own
  page and a link to it (see "Artist pages"). Videos and Music show both open statuses at once
  with `StatusBoard` / `StatusSection` from `@/components/layout/status-board`
  (in progress left, the queue as a 320px column on the right from `lg:`)
  and need no toolbar: their add button (default variant, like every main
  action) sits at the end of the queue column
  (full width, below the last item or its empty state) and inside the page's
  empty state when nothing is open. Artists put gender and type into
  "Filters", next to "Only disbanded" and "Music only" (`isMusicOnly`, stored at
  the artist, ADR 0043: never conclude it from missing members; by default they are
  shown with the others, ADR 0045; "Add artist" adds only these, from a YouTube Music link); they and the search live in the URL, so "Back" from an artist
  keeps them. Never put filters
  or actions left next to the search, and no switches in the row: a filter
  goes into the "Filters" menu. Action = `Button` with a lucide
  icon, e.g. `Plus` for "Add …", `Pencil` for "Edit …". "Filters" and the
  action keep the default size (32px), as high as the search and the first
  row; buttons inside cards, tables and dialogs use `size="sm"` (28px).
- **Icon buttons:** only two sizes. `size="icon-sm"` for actions in the
  content (tables, cards, dialogs, controls on a video thumbnail);
  `size="icon"` for the header, the navigation and a page's first row. No `icon-xs` / `icon-lg` and
  no custom button sizes. Controls on a video thumbnail only add the dark
  player background (`playerControlClassName`), not a different size.
- **Icon sizes:** we keep shadcn's sizes and do not override them, so the
  `ui/` files stay unchanged and nobody has to remember special cases.
  - Inside a shadcn component (Button, Badge, dropdown/select item, Empty)
    never set `size-*` on the icon: the component decides (Badge 12px,
    `Button size="sm"` 14px, everything else 16px). No `[&_svg]:size-*`
    overrides at the call site either. If the size does not fit, pick a
    different component size instead.
  - Icons outside a shadcn component get one of two sizes: `size-4` (16px)
    next to text (search fields, list rows, labels) and `size-6` (24px) for
    large, decorative ones (logo, GitHub, play symbol on a thumbnail, status
    icon in the status dialog, icon on an artist's section card).
  - Images are not icons: e.g. the album cover placeholder scales with
    `size-1/2`.
- **Picture sizes:** only these, no new ones.
  - Avatars (`ProfilePicture`): 24px beside a name (`size-6`), 48px in a row (`size-12`),
    64px on a card (`size-16`), 80px beside the facts of an artist, member or channel (`size-20`).
  - Thumbnails, always 16:9: 80px wide in a row (`w-20`), 320px on a video's page (`w-80`), else as wide
    as the card.
  - Album covers: 48px in a row, 112px in To-Listen, 160px in Listening and on the album's page.
- **Submit buttons in dialogs** name the action, never just "Save":
  adding → "Add …" ("Adding…" while pending), editing → "Save …"
  ("Saving…"), e.g. "Add video", "Save artist", "Save keyword". The
  button that opens the dialog says the same ("Add video", "Add album"). If one
  dialog does both, pick the label from whether an existing item was passed.
  Render both texts with `PendingLabel` from
  `@/components/common/pending-label`: it adds a spinner left of the running
  text and keeps the button's width (also the extension's "Send 2 scenes" →
  "Sending…"). Deleting works the same ("Delete video" → "Deleting…"). The
  dialog stays open until it is done, so pass `mutateAsync` (never `mutate`)
  to `onConfirm` of `DeleteIconButton`, and an error shows in the dialog.
- **Detail pages** (one artist, member, album, video, channel) start with
  `DetailBreadcrumb` from `@/components/layout/detail-breadcrumb`
  (e.g. `Artists › tripleS › Members › ChaeWon`). Every parent is a page of its
  own, also the year of a video or album (`Artists › tripleS › Videos › 2026 › …`,
  helpers in `artist-breadcrumb.ts`), so the breadcrumb leads to the
  neighbours of a page. A video's page shows its `h1`
  as the `title` of one `DetailMediaCard` from
  `@/components/common/detail-card`: the picture left, the title and facts
  right of it, like an album's header. The facts (status, type, counts,
  aliases, …) are `DetailRow`s in that card, not badges next to the title. Every list of rows is a `DetailList`: each label
  sits on the first line of its value, so a long value (a title, a path)
  hangs below and the labels stay evenly spaced. Every line is 20px high, text
  or badge, so all rows have the same distance (`fact-rows.layout.test.tsx`);
  a badge that may wrap uses `py-px` to stay that high. A video's rows are in
  the order Description, Rating, Channel, Video title, Published, Duration, Watched (the day, only when known; "Rewatched", "[3x] last on 24.12.2026", after a rewatch), Members,
  then its tags (Topics, Moments, Keywords); a video of Entertainment leaves out
  an empty Description and empty Members. Its description is only that row, not a big title above (`titleHidden`,
  `sr-only` h1). From `2xl:` (before, the "Highlights" column leaves no room) six rows go down beside the thumbnail, as many as
  fit its height (fewer when a long value wraps: `useRowsPerColumn` measures them),
  and the rest continues in a second column (`flowRows` of
  `DetailMediaCard`; each child is one row); a highlight's card
  shows its description as a row the same way ("—" without one). Deleting and the status are not part of the edit
  dialog. **What the user does with the thing a page is about sits right of the breadcrumb**
  (artist, member, channel, album; `action` of `Toolbar`), always in this order: `SubscribeButton` (`inHeader`), `EditButton`
  ("Edit"), the trash icon (`DeleteIconButton` with `inHeader`); outlined, 32px, on phones only the icons. The card
  below only informs, with nothing in its corners: on the large monitor icons there stood far from everything. An album's status stays
  at the bottom of its card. A link is used where it is written: a channel's URL opens YouTube, with the copy icon
  right of it. A video shows its actions like the Watching card instead: play on the
  thumbnail, status, copy link, "Rewatch video" (`RewatchButton`, only for a seen video),
  edit and delete in the bar at its bottom (`VideoDetailThumbnail`), so it needs no "YouTube" row. Its page is a
  `StatusBoard` like Videos: "Video" on the left (a `StatusSection` without
  a count) with a `DetailMediaCard`, the facts beside the
  thumbnail like an album's header; "Highlights" on the right, like
  To-Watch: the count (no limit shown), cards with the highlight's picture
  (`HighlightPicture`: its own frame, ADR 0027, else a placeholder like
  the section cards, the yellow `ImageOff` circle and "No picture of this
  scene yet", or for a protected video (ADR 0028) a gray `ShieldOff` and
  "No picture possible: protected video"; never the video's thumbnail,
  which shows another moment;
  time, edit and delete in the bar on it), an `EmptyState`,
  and "Add highlight" at the end. The picture behaves like the video's
  thumbnail: full width on phones, 320px with the text beside it below
  `lg:` (wider would be blurry and fill the screen), the whole 320px
  column with the text below from `lg:`. Both columns use `Card size="sm"`, so the thumbnail and the
  first highlight's picture start at the same height.
  Below the video, `RelatedVideos` lists the videos it belongs together with (ADR 0051,
  `groupVideoIds` from the backend), oldest first, without the
  opened one, which is right above. In a list sorted by rating
  (`VideoRowList`) they stand below each other in one frame (`FramedRows`,
  without a background; "2 related videos" at the right edge from `lg:`), never indented, so all ratings
  stay below each other; when the
  others are not in that list, the info line says "1 related video". Without any, only the outlined button
  "Add related videos" shows, no empty box. Never link videos automatically:
  the dialog only suggests. Who belongs to a group, its order, joining two groups and the
  suggestions are decided by the backend.
  An album's page and the album cards on Music all use `AlbumHeader`
  from `@/components/music/album-header`: the cover, and beside it the release type as a
  plain `Badge`, the title, and one `MetaLine` with the artist's picture and
  name (linked to the artist page), release date and song count. Listening
  and the album page (an `h1` there, with edit and delete right of the
  breadcrumb) show it large (160px cover, the title `text-2xl sm:text-3xl`, text at
  the bottom of the cover, plus
  length and the rating once there is one), then the songs, then
  `CardActions`; To-Listen shows it `compact` (112px cover with the text at
  its bottom, the cover as wide as its
  status select below; `text-2xl` title, only the artist below it, because more facts wrapped in the 320px column; no
  songs), then `CardActions`. The songs are a `Table` (`TrackList`) with the
  headers `#`, Title, Artist (linked like in the header; below the title on
  phones), a `Clock` for the duration and a `Star` for the rating (like
  IMDb's 1–10 rating); number, duration and rating are centered. A song with an official
  music video gets a small `Video` icon after its title. The Artist column
  is the album's artist plus the guests from "feat."/"ft."/"featuring" in
  the title (`trackPerformers`); unit members are not shown, because
  neither the title nor YouTube Music's credits name them.
  A line between the songs and a hover background, like in every list.
  A song from the PC says "Imported" instead of "–" in its rating
  (`TrackRatingSelect`) until it is rated or skipped (`isImported`, ADR 0042).
  `/music/imported` lists these songs of all artists; a `LinkBox` below
  "Listening" leads there while any are left.
- **Cards in a list** (Watching, Listening, To-Watch, To-Listen, highlights)
  share one order: the names (channel or artist, title) on top, then picture
  and facts, and at the bottom one action row (`CardActions` from
  `@/components/common/card-actions`): what the user sets on the left (status
  select, a highlight's time), what they do with the item on the right
  (edit, then delete as the last item). So the user finds everything they
  can change in one place, and delete sits farthest from the status. Album
  cards (Listening, To-Listen) put the names beside the cover instead
  (`AlbumHeader`), and video
  cards with a thumbnail (Watching, To-Watch) are the exception to "names
  on top" too: the thumbnail comes first and channel and title sit below it, so
  two cards side by side keep their thumbnails at the same height. On a
  video thumbnail the bar at its bottom is that row (To-Watch: status,
  subtitles and delete, no play button or timeline); on phones the Watching
  card puts delete in a second row of that bar (no room next to status, time
  and the combined button at 320px).
- **Lists of short rows** (an artist's videos, highlights, releases and
  songs) are a `RowList` of `LinkRow`s from `@/components/common/row-list`:
  picture, title and one `MetaLine`, a line between the rows and a hover
  background, like in a table. They sit in a `Card className="p-2"` or a
  `CollapsibleBox` (8px, too), so the text lines up with the box's title. Rows that belong to someone
  (an artist's channels, its new videos) are a `RowListCard`: the name (`h3`) and the count above them. A long
  text (a highlight's video) is the last item of its info line; the video's
  name is left out when it is the highlight's title (often, ADR 0025).
- **Hover on rows:** the first row of a list is round at the top, the last one
  at the bottom (a single row both), so the hover background fits the card's
  round corners. Below a table's header row the first row stays square, or a
  gap to the header's line would show. `RowList`, `SystemFacts` and the tables use the classes from
  `@/components/common/rounded-rows`; a new list or table does, too. A table's
  header row has no hover (`hover:bg-transparent`).
- **Cards that open a page** (artists, members, channels, related artists,
  sections) are always a `SectionCard` in a `SectionCardGrid`, never built by hand.
  Three lines: the name, the counts as plain text, then the badges (`children`),
  always in a row of their own, 4px below. The picture or icon circle is 64px, as high
  as these three lines, so cards with and without badges have the same height.
  Never put a badge directly below a title without that gap; rows (`LinkRow`) keep
  theirs in the info line, 4px below the title.
  An artist's card shows the averages of the videos and the music below the info
  line (`ArtistRatings`: `RatingBadge`s with the camera or the note, `kind`); an
  Entertainment channel's card does the same, its topics right of the rating.
  Its info line has only the videos and releases (`videoCount`, `releaseCount` from the backend, ADR 0049; no members: the artist's page counts them),
  leaves out "0 videos" and "0 releases", and an artist saved only for
  its music has a teal note right of the name (`labelIcon`).
- **Artist and member pages** show the name and picture on an
  `SectionCard` from `@/components/common/section-card` (round 64px picture, name, "N details"; `sr-only` h1)
  that opens their details page (`artistPath(name, "details")`,
  `memberDetailsPath`). The details are cards as
  wide as the page, one below the other like on System › Storage (`sr-only`
  h1), but compact inside, not table rows, which cost too much height. First a
  `FactsCard` from `@/components/common/detail-card`: the picture (80px) left
  of the facts, "Edit" right of the breadcrumb; from `lg:` three rows go down beside
  it and the rest into the next columns, like on a video's page and at the same
  distance (`FlowingDetailList`). An artist's "Rating" shows
  the same badges as the card on `/artists` (`ArtistRatings`): the average of
  the watched videos, and that of all songs of the listened releases (each song
  counts the same). The backend calculates these overall ratings, and a channel's,
  on every read (ADR 0041); the app averages only lists it filters itself
  (`averageRating` in `lib/average-rating.ts`: years, boxes, keywords). An artist's
  members are only counted there, and "Contract end" is an estimate (ADR 0040).
  What a saved item means (`isSeen`, `lastWatchedAt`, `contractEnd`, `isPast`, `matchedArtistId`, `artistChannelId`, `isImported`, a tag's `usage` per kind) is
  always decided by the backend, never by a rule in the app (ADR 0044). Then `VideoInsights` from
  `videos/video-insights.tsx`: "Keywords", badges with their number of videos
  (`countTags`: once per video, whether on the video or its highlights; for a
  member only their own highlights; a click searches the videos), for an artist
  with the average rating of these videos as the colored end of the badge (`tagRating`, only from 3
  rated videos; also a column of the Tags page's tables), and the
  videos watched again ("Rewatched 3x"). No years: too few videos per year,
  and a rewatch belongs to another year than the video.
  The member page shows its card in the artist page's grid, next
  to a "Videos" and a "Highlights" card that open the member's videos and
  highlights (`memberVideosPath`, `memberHighlightsPath`), built like the
  artist's (`VideosOverview`, `VideosOfYear` from `videos/video-list-pages.tsx`,
  `HighlightsOverview`, `HighlightsOfYear` from
  `highlights/highlight-list-pages.tsx`). A member's videos are all they are
  tagged in, on the video or a highlight, whatever its status
  (`memberVideosOf`), so the page lists as many as the member list counts. A
  "Channels" card (`memberChannelsPath`, ADR 0032) appears only when the member runs
  a channel; the member list counts channels only then, too.
- **Artist pages:** the artist page (`/artists/triples`) shows only
  `SectionCard`s (`sr-only` h1), laid out like the cards on the
  artists page (round 64px picture or icon, name, info line; same grid):
  first the artist's card (official channel picture, name, "4 details"),
  which opens the details
  (`artistPath(name, "details")`: debut, type, gender, status and edit,
  `sr-only` h1), then one card per section with its counts: Videos, Highlights (of all
  the artist's videos, whatever their status: scenes are mostly marked while
  watching), Music, Channels, Members, and Related only when an artist shares members. An artist saved only
  for its music (`isMusicOnly`, ADR 0043) has no Members card, also with saved members (ADR 0048), and Videos and
  Highlights only once there are any. Each
  section is its own page (`artistPath(name, "music")`) with
  `ArtistSectionHeader` (breadcrumb, `sr-only` h1). A page without a
  search passes its filters and action to the header (`filters`, `action`),
  so they sit right of the breadcrumb instead of in a row of their own
  (music, a music year, channels, members); a page with a search (videos,
  highlights) keeps its `Toolbar` below the breadcrumb. Videos, Highlights
  and Music list "All …" as a `CollapsibleBox`, then one `LinkBox` per year
  to its own page (`artistYearPath`, `/videos/2026`; videos without a date
  use `unknown`). Videos (also a member's) and Music show the average rating of
  each box first (the cards on the artist page show only counts); highlights do not: most
  are not rated. Filters and the search (`?q=`, `useSearchParam`) live in the URL and the year links
  keep them. A keyword badge opens that search (`artistSearchPath`): a video's
  keywords the videos, a highlight's the highlights; old
  `/artists/…/keywords/…` links go to the videos' search. Topics,
  moments, tags of a video without an artist and the badges in the tables of
  the Tags page open the tag's own page instead (`tagPath`, `/tags/topics/movies`):
  every video and highlight that uses it, whoever the artist is, to find where
  a tag has to be removed before it can be deleted. Row lists across
  artists leave out `artistName`, so each row names its artist.
  Music's "Import releases" is the header's action left of "Filters";
  below `sm:` it says only "Import", so it fits next to the breadcrumb.
  Old `?tab=` links are sent to the section's page.
- **Entertainment pages** (`/entertainment`, ADR 0035): channels outside
  "Artists", laid out like the artists page (search, `SectionCard`s). A card
  shows the average rating of its seen videos (`rating`,
  from the backend, ADR 0041), the best channel first. A channel's page
  (`ChannelPageLayout`, shared with the artist's channels, with edit and delete;
  only its status can be edited, active or inactive) lists "All videos"
  and one `LinkBox` per year of publication, each with its average; a year is
  one list, like an artist's (ADR 0037). No change of a rating ("−2.0") and no
  months: both confused. A channel's topics (badges on its card, the "Filters"
  menu, each year's info line; the badges with their number of videos, "movies 5", never "5x", which means a rewatch) are those of its seen videos (`topicsOf`), never
  set on the channel (ADR 0036). A video's page is the artist's (`VideoDetails`);
  links to a video use `videoPagePath`. The details dialog recognizes a video of
  such a channel; for any other channel "Belongs to" (`VideoSectionField`)
  switches from Artists to Entertainment and adds the channel on saving. Keep it easy to remove: its own code
  stays in `routes/entertainment/`, `api/entertainment.ts`,
  `hooks/useEntertainment.ts` and `lib/entertainment-paths.ts`, and shared
  components get props instead of importing from there (the details dialog is
  the exception: it adds the channel).
- **Overview** (`/`, ADR 0053): the start page only sorts new videos and never opens one; watching starts
  on Videos. Its task is a quick overview, so it stays low: one section "New videos" with its count,
  "Subscriptions" and "Filters" in the first row, and in it one `RowListCard` per artist
  (`groupByArtist`), by name, Entertainment last, so nothing moves when new ones arrive. A `NewVideoRow` (also for the
  hidden videos of a channel) is as high as a row of an artist's videos and ends with the user's decisions, on phones in a line below:
  "To-Watch", "Watching" and, in gray without a frame, "Dismiss" (one click each, all with text: icons alone are ambiguous).
  "Dismiss" does not ask, because it can be undone. What only informs is in the info line, first the
  subtitles (`SubtitlePill` with `inLine`, a button only while there is something to look for; none for a video that needs no
  subtitles), then the length. A decided row
  stays in its place until the page is left, faded and with "In To-Watch" or "Dismissed" instead of its info line,
  so the next one does not slide under the mouse. After "Dismiss", "Undo" and
  "Hide series…" take the place of "To-Watch" and "Watching", right beside the clicked button. "Hide series…" (`HideSeriesDialog`) hides all videos
  of the same series: only there, because only then the question comes up, and the rows need no fourth button. The backend suggests the
  parts of the title and counts the matches; then the row says "Series hidden", and the
  video is one of the channel's hidden videos instead of a dismissed one. A card's heading leads to the
  artist, the channel's badge in a row (like on a video's page) to the channel's page.
- **Subscriptions** (`/subscriptions`, ADR 0053): two sections below each other, each a
  `StatusSection` with its count like "To-Watch" (24px apart, `space-y-6`): "Artists", one card per
  artist with its channels as rows (nobody remembers the names of all fan channels), and
  "Entertainment", one `SectionCard` per channel. A section without a match is left out. The first section shares its
  row with the search and "Filters". A page that
  lists several kinds of things does the same: headings with counts, no card around cards. The
  artists' cards differ in height, so they stand in CSS columns, not in a grid, which would leave
  gaps. Subscribed ones come first, decided once when the page opens, so nothing moves under the
  mouse after a click on a bell (`SubscribeButton`). There is only one page
  per channel, below its artist (`/artists/nmixx/channels/nmixx`, `channelPath`) or in Entertainment; links from
  here and from the Overview lead there (`subscribedChannelPath`). Its card looks like an artist's details
  (`ChannelPageLayout`, an 80px picture, the name only in the breadcrumb). A subscribed channel ends with a `SubscriptionSection`:
  "Subscription" with "Edit rules" in the heading's row (it names the rules, because "Edit" in the
  page's first row edits the channel) and one card, because the rules and what they hide belong together: the rules as
  facts (from `lg:` in two lines, from `2xl:` in one, because no picture stands beside them), and below a line "Hidden videos", the rows of the Overview with the reason as the first badge of the
  info line. Never mix the rules into the channel's card or give the hidden videos a section of their own.
- **Tags pages** (`/tags`, ADR 0038), under `routes/tags/`: the overview is
  built like System's, one `SectionCard` per kind (`TAG_GROUPS`) in the color of
  the content it is for (`tagGroupLooks`): keywords violet (artists), topics
  orange (Entertainment), moments yellow (highlights). A kind's
  page (`/tags/moments`) is its table with "Add moment"; the page decides the
  kind, so the form only asks for the name. It counts only the use as this
  kind (`usage` from the backend, ADR 0047), and the trash icon takes a tag of two kinds out of this
  one only. Old `/keywords` links are sent to the new pages.
  The table has the same columns on every screen; below `sm:` the headers of the numbers are
  only icons (`phoneIcon` of `SortButton`: star, camera, sparkles), because the words do not fit.
- **System page** (`/system`, ADR 0029): facts for the developer, not for
  daily use, built like an artist's page: the breadcrumb "System" alone
  (`sr-only` h1), so nothing changes its look when "› Status" joins it, and one
  colored `SectionCard` per part (Status, Storage, Backup, Raspberry Pi, Coverage, Tests),
  each its own page under `routes/system/` with `SystemPageHeader`
  (breadcrumb `System › …`, `sr-only` h1). Storage and Raspberry Pi load
  `GET /system` (`useSystem`); the overview passes `throwOnError: false`,
  so Status still opens while the database is down. Disk space and CPU
  temperature use the traffic light (`system-format.ts`). Storage stacks its
  cards (Disk, Pictures, Database) on every screen; the disk names its device
  and folder from `/proc/self/mountinfo`. In development (no commit in
  `GET /health`, `isDevelopment` of `useHealth`) the backend would report the
  PC and never gets a backup report, so Raspberry Pi, Backup and Storage's
  disk show an `InfoAlert` instead of the facts, and their cards on the
  overview say "Only in production" (so does "Last backup" on Status). Backup reads `lastBackupAt` from
  `GET /health` (ADR 0030); the header's status dot turns amber after 2 days
  without a backup and red after a week (`useSystemState`). Old `/coverage`
  links are sent to `/system/coverage`.
  Every System page looks the same: cards as wide as the page, one below the
  other, on every screen. Facts are `SystemFact`s in a `SystemCard`
  (`@/components/common/system-card`): muted label at the left edge, value at
  the right edge, without icons, a line between the rows and a hover
  background like in a table. The lines are inset by 8px like in the tags
  table, never edge to edge. No title on a page with only one card
  (the breadcrumb names it); a hint goes below the rows as an `InfoAlert` or
  `WarningAlert` in a `SystemNote`, never as plain gray text. Coverage and Tests share `WeekTable` (`routes/coverage/week-table.tsx`);
  stacked on a phone, their numbers sit at the right edge, too. `DetailRow`
  and `FactsCard` stay for the detail pages (artist, member, video, channel). The
  "Rewatch this video?" dialog lists its times with the same rows.
- **Navigation:** no "Back" buttons – the header navigation leads back to
  every main page, the breadcrumb to the pages above a detail page.
  The main pages are in the order Videos, Music, Artists, Entertainment: Videos and Music
  look alike, and Artists links to both. All four are in the header on
  every screen, never in the menu. Every header link has its icon
  right of the label (`size-4`); below `sm:` the main pages show only the
  icon (the label is `sr-only`), because four labels do not fit. The main pages have the same icons as the
  artist's sections (`Video`, `Music`, `Users`), like Tags; System shows
  the status dot (traffic light) in place of an icon.
- **First row:** the first row of every page is 32px high, as high as a
  search field: `DetailBreadcrumb` has `min-h-8`, so a breadcrumb alone, with
  a button or a search all start the content at the same height and
  nothing jumps when the user moves between pages. On Videos and Music the
  first row is the `StatusSection` heading (`min-h-8`, 12px above the cards
  like the toolbar's `space-y-3`); their loading state keeps its place with
  `StatusSectionSkeleton`. A kind of tags shows its breadcrumb and "Add topic"
  in one `Toolbar`. Keep it that way: no
  taller control (`size="lg"`, a second line) in the first row on desktop.
- **Spacing:** pages use `space-y-3` between their rows (first row, cards,
  boxes), the same 12px as `gap-3` in lists and grids, so the first row sits
  close to the content below it. Every page uses the same value, so the
  content does not jump between pages.
  The extension's overlay is tighter, to stay low over the video: 6px padding (`p-1.5`) and
  6px between the rows of a video's details, a scene or an edited highlight. Its content
  starts and ends 12px from the edge: logo, "Members" and a highlight's time on the left, the
  close and trash icons and the save buttons on the right (`scenes-overlay.layout.test.tsx`).
  What is open or edited there has the same weak background (`bg-muted/50`), but none
  while the overlay is see-through, where it would hide the video.
  Do not add extra padding (`p-6`) around page content – `RootLayout` already
  provides it.
- **Empty states:** use `EmptyState` from `@/components/common/empty-state`
  (built on shadcn's `Empty`) for pages and sections, e.g.
  `<EmptyState icon={Video} color="videos" title="No videos yet" />`. Icons:
  the content's icon in its color for missing content (`Video`, `Sparkles`
  for highlights, `Music`, `Tv`, `Users`, `Network`; a kind of tags has its
  own, `tagGroupLooks`), `SearchX` for "no search results",
  `CircleAlert` for "not found", `Construction` for placeholders. Small hints
  inside an already bordered box (table row, dialog) stay plain
  `text-sm text-muted-foreground` text.
- **Loading and error states:** loading with `Skeleton` (same size and spacing
  as the real content) and `role="status"`. Inline errors with `FieldError`
  from `@/components/ui/field` (also outside forms): it sets `role="alert"`
  and renders nothing when empty, so `<FieldError>{error}</FieldError>` needs
  no `{error && …}`. Which errors a component shows itself is described in
  "Data loading and errors" below.
- **Messages** (forms, dialogs, hints on a page) have three levels, like the status
  colors:
  - **Error (red):** `FieldError` under the field. Saving is not possible
    (a missing required field, an invalid link or time).
  - **Warning (amber):** `WarningAlert` from
    `@/components/common/warning-alert` for something the user has to fix or
    add (data YouTube did not provide, a missing channel or members). The
    title says what is missing, the description what to do. When the app can
    start the fix, pass it as `action` (e.g. an "Open on YouTube" link), so
    the user does not have to look for it.
  - **Info (neutral):** `InfoAlert` from `@/components/common/info-alert`
    (the `Info` icon), when nothing needs to be done but the user should know
    why something is the way it is, e.g. "This position is already saved."
    next to a disabled save button, or "YouTube only provided the year …".
    Where its box is too big (beside a heading, below chips, in the extension),
    `InfoLine` from `@/components/common/info-line` shows the same icon in one line.
    Gray text without an icon is only a description: under a dialog's title, what the dialog is for. Better than
    any hint is a control that needs none (a choice "No limit" instead of "Leave the field empty for no limit").
  - **No dead ends:** when something cannot be saved because it already
    exists, say so with `AlreadySavedNote` from
    `@/components/common/already-saved-note` and lead to it: "This video is
    already saved." with "Go to video" to its page, or "Show video" (focus on
    its card) when it has no page yet. The backend sends the saved item's id
    with the 409 (`AlreadyAddedError` in the app). Used for videos, albums
    and channels.
- **Required fields:** the label shows `(required)` (visible only, the control
  carries `required`/`aria-required`). Forms with more than one required
  field, or with controls the browser cannot check (radio cards, combobox,
  date picker), set `noValidate` and check in the submit handler: show
  every error at once in a `FieldError` under its field, set `aria-invalid`
  on the control (red border), and move the focus to the
  first missing field. Labels stay uncolored (no `data-invalid` on `Field`),
  so the label and its `(required)` hint keep one color. Errors appear after the first save attempt and vanish
  as soon as the field is fixed. Example: `dialog-video-details.tsx`.
- **Dates:** `DatePicker` from `@/components/common/date-picker`, never
  `<input type="date">` (browser format and a light calendar). Format and
  compare dates and times with date-fns (`format(date, "dd.MM.yyyy")`,
  `formatDistanceStrict`, `differenceInHours`, `formatDuration`), not with
  `Intl.DateTimeFormat` or hand-made millisecond math. Dates without a
  time from the backend ("2026-06-01") go through `lib/format-date.ts`
  (`formatGermanDate`, `parseIsoDate`, `toIsoDate`), which reads them as
  local midnight so the day never shifts.
- **Inputs with an icon** (search, URL fields): use `InputGroup` with
  `InputGroupInput` and `InputGroupAddon` from `@/components/ui/input-group`,
  no absolutely positioned icons.
- **Choosing an artist:** use `ArtistCombobox` from
  `@/components/common/artist-combobox` (type to filter, disbanded artists in
  their own group), not a `Select`: the artist list keeps growing.
- **Delete triggers:** `DeleteIconButton` from
  `@/components/common/delete-icon-button` – the trash icon at the bottom
  right of a card (last item of its action row) or at the end of a detail page's first row, which asks in a dialog ("Delete this album?")
  before deleting. It uses `variant="ghost"` (outlined in the first row and on a thumbnail) with `destructiveGhostClassName`
  from `@/components/common/destructive-ghost`; only the confirm button in
  the dialog uses `variant="destructive"`. Edit dialogs have no delete
  button (a song in the album dialog is the exception: it is part of what
  the dialog edits). The `X` icon only closes something or clears a choice in a
  form (an artist, a search); what is taken off a page gets the trash icon.
- **Never a dialog on top of a dialog**, so no `DeleteIconButton` inside a
  dialog. Something small that can be saved again (a rewatch, ADR 0039) is
  deleted at once, like a new video is dismissed on the Overview (ADR 0053): it stays, struck through, until the dialog closes (or the page is left), with
  "Undo" left of the clicked icon, which stays in its place, disabled. Never put a
  button that confirms or undoes where that icon was: a double click would
  hit it.
- **Undo** always looks the same, in the app and the extension:
  `UndoIconButton` from `@/components/common/undo-icon-button` (the `Undo2`
  icon without text, named by its `label`, e.g. "Undo delete"), next to what made the change
  and only while there is something to undo. `RotateCcw` means "from the start"
  (playing a highlight), never undo.
- **Base UI triggers:** `DialogTrigger`, `DialogClose`, `DropdownMenuTrigger`, …
  already render a `<button>`. Never nest a `<Button>` inside them; pass it via
  the `render` prop instead:
  `<DialogTrigger render={<Button size="sm">Add</Button>} />`.
  If you use a render *function*, forward its props
  (`render={(props) => <Button {...props} />}`), otherwise click handlers are
  lost.
- **The highlight dialog** (add and edit) looks like the extension's editor:
  duration, members, rating, keywords, description; change a field in both.
  Only the extension folds them away behind buttons, to stay low.
  While the description is empty, a button at its right end fills in the members and
  keywords shown as its placeholder (`suggestion` of `DescriptionTextarea`).
  Adding takes start and end in one line ("09:25 ‹ › – 09:50 ‹ ›", `TimeInput`
  from `@/components/common/time-input`, shared by both; named only for screen
  readers). Editing only shows the duration, with an `InfoAlert`: it is
  changed in the extension, where the user sees the scene on YouTube; so are
  playing and the thumbnail (not shown in the dialog, the card has it). The
  digit boxes (`TimestampDigitsInput`) are only for the resume time.
  `fitContent` makes the dialog as high as its content.
- **Dialog sizes:** shadcn's `DialogContent` defaults to `sm:max-w-sm`
  (384px), which looks like a phone on desktop. Pick one of these widths
  (always with the `sm:` prefix, otherwise the default overrides it):
  confirmations ("Delete …?") keep the default; simple forms use
  `sm:max-w-lg`; large forms (e.g. video details) use `sm:max-w-2xl`;
  dialogs with tables or lists use `sm:max-w-4xl`.
  Long dialogs whose body scrolls while header and buttons stay visible use
  `ScrollableDialogContent` from `@/components/common/scrollable-dialog-content`
  (`size="2xl"` or `"4xl"`, `onSubmit` makes it a form). Forms set
  `fitContent`, so no empty space is left below a short one; only a list that
  loads (import releases) keeps the fixed height, so it does not jump.
- **Links:** do not put a `Button` inside a `Link` (nested interactive
  elements). Style the link, or use `<Button render={<Link to="…" />}>`.
  The URL of a new page has the name in it, not an id (`lib/slug.ts`;
  `channelSegment` takes the id only when two channels share a name).
- Use `cn()` to combine class names instead of template strings. Import it
  directly with `import { cn } from "cn"` (there is no `@/lib/utils`).
- **Reusing styles:** write Tailwind classes directly in the markup. Short
  combinations like `text-sm text-muted-foreground` or `space-y-3` stay
  inline; they are the style. When a *longer* class pattern repeats in three
  or more files, first look for an existing shadcn component, then extract a
  small component (structure + styles, e.g. `ScrollableDialogContent`), and
  only for pure styling on an existing component an exported class constant
  (e.g. `playerControlClassName`). No `@apply` classes in CSS; colors and
  radii belong in `src/theme.css` as tokens.

## Data loading and errors (TanStack Query)

Errors are handled in **one place**, so a new page (e.g. a statistics page)
needs no error code of its own.

- **How it works:** `createQueryClient()` in `src/lib/query-client.ts` sets
  `throwOnError` for all queries, but only while a query has **no data yet**.
  The hook then throws, and `PageErrorBoundary` (around `<Outlet />` in
  `RootLayout`) replaces the page content with `QueryError` and "Try again".
  The header stays visible. The boundary resets on its own when the URL
  changes or the health check reports the backend and database online again.
  If data was already loaded and a later reload fails, nothing is thrown and
  the page keeps showing the old data.
- **Pages** (the main data of a route): handle only `isPending` (Skeleton)
  and the empty state. Do **not** check `isError` – the component never
  renders in that state, because the hook has already thrown.
  ```tsx
  const { data: albums = [], isPending } = useAlbums();
  ```
- **Dialogs and small side lists** (artist select in a dialog, keyword
  checkboxes, …): pass `{ throwOnError: false }` and show `isError` yourself
  as inline `text-sm text-destructive` with `role="alert"`. Otherwise a failed
  list inside a dialog would replace the whole page behind it. Query hooks
  that are used in dialogs accept this option, e.g.
  `useArtists({ throwOnError: false })`. With `throwOnError: false` you
  **must** show the error, or the user just sees an empty list.
- **Mutations** (save, delete, …) never throw to the boundary. Show
  `mutation.error.message` in the form (`FieldError`) as before.
- **Queries outside the page content** (e.g. in the header, like `useHealth`)
  must set `throwOnError: false`, because no boundary catches them there.
- **API functions** in `src/api/` throw `ApiError` (with the HTTP `status`)
  for failed responses, never a plain `Error`. The retry rule
  (`shouldRetryQuery`) and the "database is offline" hint depend on the
  status: 4xx is not retried, 5xx and network errors are retried once.
- **Tests** for a page do not need an error case; the error UI is tested once
  in `page-error-boundary.test.tsx`. Test the inline error only for
  components that use `throwOnError: false`.

## Testing

- Frontend tests run with Vitest in headless Chromium
  (`@vitest/browser-playwright`). Test files sit next to the component
  (`*.test.tsx`).
- Test behavior, not styling: what the user sees, clicks, or hears, found by
  role and name. Do not assert layout utilities (`toHaveClass("px-3")`,
  `"h-7"`, `[&_…]` selectors); they break on every design change.
  `toHaveClass` is fine only for theme tokens that carry meaning, e.g. a
  status color (`text-success`) or `sr-only`.
- Tests that need the real CSS (sizes, hit testing, hover, computed colors)
  go into their own `*.layout.test.tsx` that imports `@/index.css` at the
  top, e.g. `video-card.layout.test.tsx`. Never import the CSS halfway through
  a file: it stays loaded for all later tests in that file. `setup.ts` puts
  `dark` on `<html>`, so the color tokens exist. Measure with
  `getBoundingClientRect()` / `getComputedStyle()`, and wait for dialog
  animations (`waitFor`, or `expect.poll` after a real browser hover).
- Tests that load, save, or delete data use **MSW** (Mock Service Worker)
  as a fake backend, so the real hooks and API functions run. Do not mock
  hooks (`vi.mock("@/hooks/…")`) or replace `fetch` for this.
  - Import `test` from `@/testing/msw/test` (starts the worker, resets
    handlers before and after each test) and add responses with
    `worker.use(...)`. Give every list the rendered components load a
    handler (e.g. an artist's page also loads the videos, a dialog the
    list it checks for duplicates), and add the backend before any `await`
    such as `page.viewport()`. A request that arrives after its test ended
    waits forever instead of failing; during a test a missing handler is
    still an `[MSW] Error`.
  - Locally Vitest hides the console output that CI prints (`[MSW] Error`,
    React Router warnings). Check for it with
    `npx vitest run --reporter=verbose`; a clean run prints no `stderr`.
  - Write handlers with the typed `http` from `@/testing/msw/http`: paths as
    in `openapi.yaml` (`/albums/{id}`, no `/api`), answers with
    `response(200).json(…)`. A handler that does not match the API then
    fails the type check.
  - Shared fake backends per area live in `src/testing/msw/`, e.g.
    `createAlbumBackend(albums)`: add `backend.handlers` to the worker; it
    remembers adds, deletes, and changes. For an error, put a single handler
    *before* them (the first match answers). Each `worker.use(...)` call puts
    its handlers in front of the earlier ones, so add such a handler *after*
    the call that adds the backend.
  - Render with `renderWithQueryClient` from
    `@/testing/render-with-query-client`. Check what the user sees after
    the reload, not which request was sent. When a component cannot show
    the result itself (e.g. it gets the album as a prop), check the
    backend's state instead: `backend.albums[0].status`.
  - Only when *what* is sent is the behavior (e.g. "only changed fields"),
    note the body in a handler before the backend that reads
    `request.clone().json()` and returns nothing, so the request goes on.
  - Data now arrives a moment after rendering. Wait for it (`findBy…`, or
    a control that is disabled while loading to become enabled) before
    clicking or checking. This matters most for "is not shown" checks,
    which always pass while the data is still loading. If the page shows
    no loading state, wait until `queryClient.isFetching()` is `0`.
  - Check a URL exactly (`expect(path.textContent).toBe("/artists/x/channels")`),
    never with `toHaveTextContent`: it matches a part, so a `waitFor` for
    `/channels` already passes on `/channels/8` before the page has moved
    (this made the channel delete test flaky under coverage).
  - Loading states use `delay("infinite")`. The worker is never stopped,
    because `stop()` would wait for such a request forever.
    A test of a running save or delete ("Deleting…") waits until its handler
    was called: the button changes before the request arrives, and a late one
    would change the data of the next test.
  - Mocking a hook or component (`vi.mock`) is fine only when it has
    nothing to do with what the test checks, e.g. the link list in the
    videos page toolbar test.
- **Coverage history:** measured by GitHub, not by hand:
  `.github/workflows/coverage-history.yml` runs every Sunday evening (or by
  hand from the Actions tab), calls `ci.yml`, and saves the totals of three
  parts (lines, branches, functions, with ISO week, date and commit): the
  app and the extension (`src/extension/`), counted apart from the files of
  the web app's report, and the backend. Weeks measured before that have no app
  and extension ("Not measured"). It writes them to `src/routes/coverage/coverage-history.json` in the web app
  (`scripts/coverage/record-coverage.mjs`), then commits it to `main`. A week
  without new commits is skipped. **One entry per calendar week**, a second
  run in the same week replaces it (single runs differ only by a few
  hundredths). The new entry reaches the Pi with the next image build. The
  `/system/coverage` page shows "All coverage" as a `CollapsibleBox`, then one
  `LinkBox` per year (`/system/coverage/2026`), like an artist's music; each row is
  a week with the change since the week before, only from ±0.5 (smaller is
  noise). Below `sm:` the four columns do not fit, so a week shows its
  parts below each other (week, App, Extension, Backend, each naming
  itself), not side by side. The same run counts the tests that ran
  (`tests` per part, from Vitest's `coverage/test-results.json` and the
  backend's `test-results.tap`); `/system/tests` shows them per week, weeks
  before 2026-W52 have none. The minimums below stay per package (app and extension together). Pull before pushing on Monday, the workflow may have added a
  commit. Every other CI run only writes the totals into its summary
  (`write-summary.mjs`).
- **Coverage minimums:** CI fails when the coverage falls below a minimum:
  `thresholds` in `mediamanager-web-app/vite.config.ts` and the
  `--test-coverage-*` flags of `test:coverage` in
  `mediamanager-backend/package.json`, each the whole percent below the
  coverage **CI** measured (the weekly history). Local numbers differ a
  little (time zone, operating system), so take the minimums from a CI run,
  not from a local one. They guard against losing tests, they are no target:
  raise them when the coverage has grown for good, never write tests only
  for the number. The helpers have their own tests (`node --test scripts/`,
  part of `npm test` and CI).
- Backend tests use `node --test` via `tsx`; new test files must be added to
  `test:unit` or `test:db` in `mediamanager-backend/package.json` (`npm test`
  runs both).
  - Tests that touch the database go into `test:db`. They run against
    **PGlite** (in-memory Postgres with the real migrations):
    `src/testing/test-database.ts` is preloaded and replaces `db`. Call
    `beforeEach(resetTestDatabase)`, add data with `testDb`, call the route
    with `app.request(...)`, and check the response and the saved rows.
    Example: `src/keywords.test.ts`.
  - Do not mock Drizzle with fake rows (`t.mock.method(db, …)`): such mocks
    only check the shape of the query chain and hid a real bug once (wrapped
    error codes). A `db` mock is fine only to simulate an outage (PGlite
    cannot go offline) or to fail a test when the database is called at all.
