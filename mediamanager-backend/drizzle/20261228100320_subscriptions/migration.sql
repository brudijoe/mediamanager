CREATE TABLE "new_videos" (
	"youtube_video_id" text PRIMARY KEY,
	"youtube_channel_id" text NOT NULL,
	"title" text NOT NULL,
	"published_at" timestamp NOT NULL,
	"duration_seconds" integer,
	"dismissed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "subscription_series" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "subscription_series_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"youtube_channel_id" text NOT NULL,
	"name" text NOT NULL,
	"action" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"youtube_channel_id" text PRIMARY KEY,
	"everything_else" text DEFAULT 'length' NOT NULL,
	"min_seconds" integer DEFAULT 300,
	"max_seconds" integer DEFAULT 3000,
	"last_checked_at" timestamp,
	"last_check_failed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "new_videos_youtube_channel_id_index" ON "new_videos" ("youtube_channel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_series_channel_name_unique" ON "subscription_series" ("youtube_channel_id",lower("name"));--> statement-breakpoint
ALTER TABLE "new_videos" ADD CONSTRAINT "new_videos_VK8SdT7LiokE_fkey" FOREIGN KEY ("youtube_channel_id") REFERENCES "subscriptions"("youtube_channel_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "subscription_series" ADD CONSTRAINT "subscription_series_NEZSD7tidf5u_fkey" FOREIGN KEY ("youtube_channel_id") REFERENCES "subscriptions"("youtube_channel_id") ON DELETE CASCADE;