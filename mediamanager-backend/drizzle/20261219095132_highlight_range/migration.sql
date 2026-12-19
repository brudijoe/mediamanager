ALTER TABLE "video_highlights" ADD COLUMN "end_seconds" integer;--> statement-breakpoint
ALTER TABLE "video_highlights" ALTER COLUMN "description" DROP NOT NULL;