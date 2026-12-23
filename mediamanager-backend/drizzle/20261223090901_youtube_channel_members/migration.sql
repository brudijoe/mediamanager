CREATE TABLE "youtube_channel_members" (
	"channelId" integer,
	"memberId" integer,
	CONSTRAINT "youtube_channel_members_pkey" PRIMARY KEY("channelId","memberId")
);
--> statement-breakpoint
ALTER TABLE "youtube_channel_members" ADD CONSTRAINT "youtube_channel_members_channelId_youtube_channels_id_fkey" FOREIGN KEY ("channelId") REFERENCES "youtube_channels"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "youtube_channel_members" ADD CONSTRAINT "youtube_channel_members_memberId_members_id_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT;