CREATE TABLE "video_rewatches" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "video_rewatches_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"videoId" integer NOT NULL,
	"watched_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN "classic" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "video_rewatches_video_id_index" ON "video_rewatches" ("videoId");--> statement-breakpoint
ALTER TABLE "video_rewatches" ADD CONSTRAINT "video_rewatches_videoId_videos_id_fkey" FOREIGN KEY ("videoId") REFERENCES "videos"("id") ON DELETE CASCADE;