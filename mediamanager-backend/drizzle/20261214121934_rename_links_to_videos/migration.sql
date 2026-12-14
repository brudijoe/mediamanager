-- The table is called after the "Videos" tab now; "links" dates from the subtitle
-- checker, which only knew links. Postgres keeps the old names of keys and the
-- identity sequence when a table is renamed, so they are renamed by hand to the
-- names Drizzle derives for the new tables.
ALTER TABLE "link_members" RENAME TO "video_members";--> statement-breakpoint
ALTER TABLE "links" RENAME TO "videos";--> statement-breakpoint
ALTER TABLE "video_highlights" RENAME COLUMN "linkId" TO "videoId";--> statement-breakpoint
ALTER TABLE "video_members" RENAME COLUMN "linkId" TO "videoId";--> statement-breakpoint
ALTER SEQUENCE "links_id_seq" RENAME TO "videos_id_seq";--> statement-breakpoint
ALTER TABLE "videos" RENAME CONSTRAINT "links_pkey" TO "videos_pkey";--> statement-breakpoint
ALTER TABLE "videos" RENAME CONSTRAINT "links_url_key" TO "videos_url_key";--> statement-breakpoint
ALTER TABLE "videos" RENAME CONSTRAINT "links_artistId_artists_id_fkey" TO "videos_artistId_artists_id_fkey";--> statement-breakpoint
ALTER TABLE "video_members" RENAME CONSTRAINT "link_members_pkey" TO "video_members_pkey";--> statement-breakpoint
ALTER TABLE "video_members" RENAME CONSTRAINT "link_members_linkId_links_id_fkey" TO "video_members_videoId_videos_id_fkey";--> statement-breakpoint
ALTER TABLE "video_members" RENAME CONSTRAINT "link_members_memberId_members_id_fkey" TO "video_members_memberId_members_id_fkey";--> statement-breakpoint
ALTER TABLE "video_highlights" RENAME CONSTRAINT "video_highlights_linkId_links_id_fkey" TO "video_highlights_videoId_videos_id_fkey";
