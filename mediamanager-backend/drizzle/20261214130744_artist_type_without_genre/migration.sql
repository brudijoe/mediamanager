-- The type tells groups, bands (they play instruments) and solo artists apart.
-- The genre is dropped: every artist was "K-Pop", and nobody wants to keep it up.
ALTER TABLE "artists" ADD COLUMN "type" text DEFAULT 'group' NOT NULL;--> statement-breakpoint
ALTER TABLE "artists" DROP COLUMN "genre";--> statement-breakpoint
-- The existing bands and solo artists; on an empty database these change nothing.
UPDATE "artists" SET "type" = 'band' WHERE "name" = 'QWER';--> statement-breakpoint
UPDATE "artists" SET "type" = 'solo' WHERE "name" IN ('CHUU', 'Jessi', 'Jo Yuri', 'The Deep', 'YENA', 'Yves', 'Lee Chaeyeon');
