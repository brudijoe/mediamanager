-- The description is optional now and an empty one shows the YouTube title (ADR 0024).
-- A description that is only the title is that fallback saved as a copy, so it becomes
-- "no description of our own". Descriptions written or changed by hand stay.
UPDATE "videos"
SET "description" = NULL
WHERE btrim("description") = btrim("title");
