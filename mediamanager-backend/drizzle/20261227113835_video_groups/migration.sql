CREATE TABLE "video_groups" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "video_groups_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN "group_id" integer;--> statement-breakpoint
CREATE INDEX "videos_group_id_index" ON "videos" ("group_id");--> statement-breakpoint
ALTER TABLE "videos" ADD CONSTRAINT "videos_group_id_video_groups_id_fkey" FOREIGN KEY ("group_id") REFERENCES "video_groups"("id") ON DELETE SET NULL;