// Same rules as `mediamanager-backend/src/lib/youtube.ts`, so both sides agree on what a video link is.

/** Reads the video ID from common YouTube URL formats (watch, youtu.be, shorts, embed, live). */
export function getYouTubeVideoId(link: string): string | null {
    try {
        const url = new URL(link.trim());
        const hostname = url.hostname.replace(/^www\./, "");
        let videoId: string | null = null;

        if (hostname === "youtu.be") {
            videoId = url.pathname.split("/").filter(Boolean)[0] ?? null;
        } else if (hostname === "youtube.com" || hostname === "m.youtube.com" || hostname === "youtube-nocookie.com") {
            if (url.pathname === "/watch") {
                videoId = url.searchParams.get("v");
            } else {
                videoId = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null;
            }
        }

        if (videoId && /^[\w-]{11}$/.test(videoId)) return videoId;
        return null;
    } catch {
        return null;
    }
}

/** Reads the start time from `t=926`, `t=926s`, `t=15m26s`, `start=926` or `#t=926`. */
export function getYouTubeTimestampSeconds(link: string): number | null {
    try {
        const url = new URL(link.trim());
        const hashParameters = new URLSearchParams(url.hash.slice(1));
        const rawTimestamp = url.searchParams.get("t")
            ?? url.searchParams.get("start")
            ?? hashParameters.get("t");
        if (!rawTimestamp) return null;

        if (/^\d+s?$/i.test(rawTimestamp)) {
            return Number.parseInt(rawTimestamp, 10);
        }

        const parts = rawTimestamp.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
        if (!parts || !parts.slice(1).some(Boolean)) return null;

        return Number(parts[1] ?? 0) * 3600
            + Number(parts[2] ?? 0) * 60
            + Number(parts[3] ?? 0);
    } catch {
        return null;
    }
}
