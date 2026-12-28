ALTER TABLE "new_videos" ADD COLUMN "english_subtitles" boolean;--> statement-breakpoint
ALTER TABLE "new_videos" ADD COLUMN "subtitle_checked_at" timestamp;--> statement-breakpoint
ALTER TABLE "new_videos" ADD COLUMN "subtitle_check_failed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "new_videos" ADD COLUMN "refresh_available_at" timestamp;