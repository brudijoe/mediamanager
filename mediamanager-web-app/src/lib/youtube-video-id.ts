// Same rules as getYouTubeVideoId in the backend (src/lib/youtube.ts).
export function getYouTubeVideoId(link: string): string | null {
    let url: URL;
    try {
        url = new URL(link);
    } catch {
        return null;
    }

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
}
