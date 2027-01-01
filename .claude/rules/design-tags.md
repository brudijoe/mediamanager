---
paths:
  - "mediamanager-web-app/src/routes/tags/**"
---

# Design of the Tags pages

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
