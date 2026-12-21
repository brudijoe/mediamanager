-- The details form started the description as "Channel - Title" (ADR 0023): copies the user
-- saved unchanged keep only the title now. Descriptions written or changed by hand stay.
UPDATE "videos"
SET "description" = btrim("title")
WHERE "description" = btrim("channelName") || ' - ' || btrim("title");
