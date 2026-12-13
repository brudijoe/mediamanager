CREATE TABLE "album_tracks" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "album_tracks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"albumId" integer NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"video_id" text NOT NULL,
	"duration_seconds" integer,
	"rating" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "albums" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "albums_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"artistId" integer,
	"artistName" text NOT NULL,
	"youtube_artist_channel_id" text,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"release_date" date,
	"release_year" integer NOT NULL,
	"cover_url" text,
	"youtube_browse_id" text NOT NULL UNIQUE,
	"youtube_playlist_id" text,
	"status" text DEFAULT 'to-listen' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "artists" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "artists_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"genre" text,
	"gender" text DEFAULT 'mixed' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"debut_date" date,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "categories_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"mainCategoryId" integer NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "idols" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "idols_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "keywords" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "keywords_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "link_members" (
	"linkId" integer,
	"memberId" integer,
	CONSTRAINT "link_members_pkey" PRIMARY KEY("linkId","memberId")
);
--> statement-breakpoint
CREATE TABLE "links" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "links_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"url" text NOT NULL UNIQUE,
	"artistId" integer,
	"title" text,
	"description" text,
	"channelName" text,
	"channel_id" text,
	"published_at" date,
	"englishSubtitles" boolean,
	"subtitle_checked_at" timestamp,
	"subtitle_notified_at" timestamp,
	"subtitleCheckFailed" boolean DEFAULT false NOT NULL,
	"refresh_available_at" timestamp,
	"position_seconds" integer,
	"duration_seconds" integer,
	"rating" integer,
	"status" text DEFAULT 'to-watch' NOT NULL,
	"isCollaboration" boolean DEFAULT false NOT NULL,
	"keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "main_categories" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "main_categories_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "members_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"artistId" integer NOT NULL,
	"idolId" integer,
	"name" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sub_categories" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sub_categories_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"categoryId" integer NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "video_highlight_members" (
	"highlightId" integer,
	"memberId" integer,
	CONSTRAINT "video_highlight_members_pkey" PRIMARY KEY("highlightId","memberId")
);
--> statement-breakpoint
CREATE TABLE "video_highlights" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "video_highlights_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"linkId" integer NOT NULL,
	"description" text NOT NULL,
	"position_seconds" integer NOT NULL,
	"keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "youtube_channels" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "youtube_channels_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"artistId" integer NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "album_tracks_album_position_unique" ON "album_tracks" ("albumId","position");--> statement-breakpoint
CREATE UNIQUE INDEX "artists_name_unique" ON "artists" ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_main_category_name_unique" ON "categories" ("mainCategoryId","name");--> statement-breakpoint
CREATE UNIQUE INDEX "keywords_name_unique" ON "keywords" ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "main_categories_name_unique" ON "main_categories" ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "members_artist_name_unique" ON "members" ("artistId","name");--> statement-breakpoint
CREATE UNIQUE INDEX "sub_categories_category_name_unique" ON "sub_categories" ("categoryId","name");--> statement-breakpoint
CREATE UNIQUE INDEX "youtube_channels_artist_url_unique" ON "youtube_channels" ("artistId","url");--> statement-breakpoint
ALTER TABLE "album_tracks" ADD CONSTRAINT "album_tracks_albumId_albums_id_fkey" FOREIGN KEY ("albumId") REFERENCES "albums"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "albums" ADD CONSTRAINT "albums_artistId_artists_id_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_mainCategoryId_main_categories_id_fkey" FOREIGN KEY ("mainCategoryId") REFERENCES "main_categories"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "link_members" ADD CONSTRAINT "link_members_linkId_links_id_fkey" FOREIGN KEY ("linkId") REFERENCES "links"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "link_members" ADD CONSTRAINT "link_members_memberId_members_id_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_artistId_artists_id_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_artistId_artists_id_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_idolId_idols_id_fkey" FOREIGN KEY ("idolId") REFERENCES "idols"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sub_categories" ADD CONSTRAINT "sub_categories_categoryId_categories_id_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "video_highlight_members" ADD CONSTRAINT "video_highlight_members_highlightId_video_highlights_id_fkey" FOREIGN KEY ("highlightId") REFERENCES "video_highlights"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "video_highlight_members" ADD CONSTRAINT "video_highlight_members_memberId_members_id_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "video_highlights" ADD CONSTRAINT "video_highlights_linkId_links_id_fkey" FOREIGN KEY ("linkId") REFERENCES "links"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "youtube_channels" ADD CONSTRAINT "youtube_channels_artistId_artists_id_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE CASCADE;