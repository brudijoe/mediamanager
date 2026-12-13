-- On 2026-12-13, 122 of 222 links were marked as "check not possible" because
-- YouTube throttled the Pi (HTTP 429), not because the videos are broken.
-- Throttling no longer sets the flag, and the next check sets it again for a
-- video that really cannot be loaded.
UPDATE "links" SET "subtitleCheckFailed" = false WHERE "subtitleCheckFailed" = true;
