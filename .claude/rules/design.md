---
paths:
  - "mediamanager-web-app/src/**/*.{tsx,css}"
---

# Frontend design conventions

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
  page and a link to it (see `design-artists.md`). Videos and Music show both open statuses at once
  with `StatusBoard` / `StatusSection` from `@/components/layout/status-board`
  (in progress left, the queue as a 320px column on the right from `lg:`), by artist (ADR 0056, see below),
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
  - Album covers: 48px in a row (also in To-Listen), 160px in Listening and on the album's page.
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
- **Cards in a list** (Watching, Listening, To-Watch, To-Listen, highlights)
  share one order: the names (channel or artist, title) on top, then picture
  and facts, and at the bottom one action row (`CardActions` from
  `@/components/common/card-actions`): what the user sets on the left (status
  select, a highlight's time), what they do with the item on the right
  (edit, then delete as the last item). So the user finds everything they
  can change in one place, and delete sits farthest from the status. Albums put the title beside the
  cover instead, and videos with a thumbnail (Watching, To-Watch) are the exception to "names
  on top" too: the thumbnail comes first and channel and title sit below it, so
  two side by side keep their thumbnails at the same height. On a
  video thumbnail the bar at its bottom is that row (To-Watch: status,
  subtitles and delete, no play button or timeline); on phones the Watching
  card puts delete in a second row of that bar (no room next to status, time
  and the combined button at 320px).
- **Open videos and albums by artist** (ADR 0056): Watching, To-Watch and Listening are one `TitledCard` per artist, To-Listen
  one `RowListCard`, both from `row-list.tsx`: the name (`OwnerName`, `h3`) and the count above, the videos or
  albums (`h4`) without a frame of their own. Groups, their order and
  names ("Entertainment", "Unknown artist" last) come from `lib/artist-groups.ts`, like on the Overview. In
  Watching a video or artist without a neighbour takes the whole row (`fillsRow`), so no gap is left.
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
  `data-loading.md`.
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

## Mobile design and target screens

The details of rule 7 in `CLAUDE.md`.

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
