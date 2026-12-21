// Takes a picture for every highlight that has none, the way the extension
// does (ADR 0027): opens the video on YouTube in Chrome, jumps into the
// scene and sends the frame shown there. For highlights marked before the
// extension took pictures.
//
// Usage: node scripts/take-highlight-pictures.mjs <api url> [--limit <n>] [--highlight <id>]… [--headed]
//   e.g. node scripts/take-highlight-pictures.mjs http://localhost:5173/api
// --highlight takes a new picture for that highlight, even if it has one.
import { chromium } from "playwright";

const FRAME_WIDTH = 640;
const FRAME_HEIGHT = 360;
// A scene often starts on a cut or a fade, so the picture is taken a little later.
const SECONDS_INTO_SCENE = 1;

const args = process.argv.slice(2);
const apiUrl = args[0]?.replace(/\/$/, "");
if (!apiUrl || apiUrl.startsWith("--")) {
    process.stderr.write("Usage: node scripts/take-highlight-pictures.mjs <api url> [--limit <n>] [--highlight <id>]… [--headed]\n");
    process.exit(1);
}
const limitIndex = args.indexOf("--limit");
const limit = limitIndex === -1 ? Infinity : Number(args[limitIndex + 1]);
const headed = args.includes("--headed");
const chosenHighlights = args
    .flatMap((arg, index) => (arg === "--highlight" ? [Number(args[index + 1])] : []));

function needsPicture(highlight) {
    if (chosenHighlights.length > 0) {
        return chosenHighlights.includes(highlight.id);
    }
    return highlight.imageFile === null;
}

/** One line of progress for the person watching the run. */
function report(line) {
    process.stdout.write(`${line}\n`);
}

async function callApi(method, path, body) {
    const response = await fetch(`${apiUrl}${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
        throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    }
    return response.status === 204 ? null : response.json();
}

function youtubeIdOf(url) {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") {
        return parsed.pathname.slice(1);
    }
    return parsed.searchParams.get("v");
}

/** Where to take the picture: a second into the scene, but never past its middle. */
function pictureSeconds(highlight) {
    const later = highlight.positionSeconds + SECONDS_INTO_SCENE;
    if (highlight.endSeconds === null) {
        return later;
    }
    const middle = (highlight.positionSeconds + highlight.endSeconds) / 2;
    return Math.min(later, middle);
}

/** Waits until the video itself plays (no ad), skipping ads when YouTube allows it; ads can run for minutes. */
async function waitForVideo(page, minimumSeconds) {
    await page.waitForFunction((minimum) => {
        const video = document.querySelector("video.html5-main-video");
        const player = document.querySelector("#movie_player");
        // The cookie dialog comes a few seconds after the page and holds the video back.
        const consent = [...document.querySelectorAll("button")]
            .find((button) => /^(Alle ablehnen|Reject all)$/.test(button.textContent.trim()));
        consent?.click();
        if (!video || !player) {
            return false;
        }
        if (player.classList.contains("ad-showing")) {
            document.querySelector(".ytp-skip-ad-button, .ytp-ad-skip-button-modern")?.click();
            video.muted = true;
            return false;
        }
        // Headless Chrome starts small (144p–360p); the picture should be sharp.
        // The best level the video has up to 1080p: asking for one it lacks kept it
        // from playing, and 4K gave empty frames.
        const sharpFirst = ["hd1080", "hd720", "large", "medium"];
        const levels = player.getAvailableQualityLevels?.() ?? [];
        const best = sharpFirst.find((level) => levels.includes(level));
        if (best) {
            player.setPlaybackQualityRange?.(best, best);
        }
        if (video.paused) {
            video.muted = true;
            video.play().catch(() => {});
        }
        return video.readyState >= 2 && video.videoWidth > 0 && video.currentTime >= minimum;
    }, minimumSeconds, { timeout: 180_000, polling: 250 }).catch(async (error) => {
        // Say what the player was doing, so a failure can be understood.
        const state = await page.evaluate(() => {
            const video = document.querySelector("video.html5-main-video");
            const player = document.querySelector("#movie_player");
            return `at ${video?.currentTime.toFixed(1)} s, ${video?.videoHeight}p, ad: ${player?.classList.contains("ad-showing")}`;
        }).catch(() => "no player");
        throw new Error(`video did not reach the scene (${state})`, { cause: error });
    });
}

/**
 * The frame at `seconds` as a WebP data URL, "blocked" for a protected video,
 * "empty" when every try gave a frame of one color.
 */
async function takeFrame(page, youtubeId, seconds) {
    // The start time in the link, because a jump inside the open player loaded
    // nothing new in a test (headless Chrome).
    await page.goto(`https://www.youtube.com/watch?v=${youtubeId}&t=${Math.floor(seconds)}`, { waitUntil: "domcontentloaded" });
    await waitForVideo(page, seconds);
    const blocked = await page.evaluate(() => document.querySelector("video.html5-main-video").mediaKeys !== null);
    if (blocked) {
        return "blocked";
    }
    return page.evaluate(async ({ width, height }) => {
        const video = document.querySelector("video.html5-main-video");
        video.pause();
        // Wait until the paused frame is on screen.
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        // Crop to 16:9 like the extension (frameCrop), so all pictures have one shape.
        let cropWidth = video.videoWidth;
        let cropHeight = video.videoHeight;
        if (cropWidth / cropHeight > width / height) {
            cropWidth = cropHeight * width / height;
        } else {
            cropHeight = cropWidth * height / width;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });

        /** Headless Chrome sometimes draws an empty frame (one color) right after the pause. */
        function isEmpty() {
            const pixels = context.getImageData(0, 0, width, height).data;
            for (let index = 4; index < pixels.length; index += 4) {
                for (let channel = 0; channel < 3; channel += 1) {
                    if (pixels[index + channel] !== pixels[channel]) {
                        return false;
                    }
                }
            }
            return true;
        }

        for (let attempt = 0; attempt < 5; attempt += 1) {
            try {
                context.drawImage(
                    video,
                    (video.videoWidth - cropWidth) / 2, (video.videoHeight - cropHeight) / 2, cropWidth, cropHeight,
                    0, 0, width, height,
                );
            } catch {
                return "blocked";
            }
            if (!isEmpty()) {
                return canvas.toDataURL("image/webp", 0.8);
            }
            // Play a moment on: the next frame is usually drawn (and past a fade).
            await video.play();
            await new Promise((resolve) => setTimeout(resolve, 300));
            video.pause();
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }
        return "empty";
    }, { width: FRAME_WIDTH, height: FRAME_HEIGHT });
}

const { videos } = await callApi("GET", "/videos");
const work = videos
    .map((video) => ({ video, highlights: (video.highlights ?? []).filter(needsPicture) }))
    .filter(({ video, highlights }) => highlights.length > 0 && !video.framesBlocked);
const total = work.reduce((sum, { highlights }) => sum + highlights.length, 0);
report(`${total} highlights without a picture in ${work.length} videos.`);

// Chrome, not Playwright's Chromium: Chromium cannot play every YouTube video.
const browser = await chromium.launch({ channel: "chrome", headless: !headed });
const context = await browser.newContext({ locale: "de-DE", viewport: { width: 1920, height: 1080 } });
const counts = { saved: 0, blocked: 0, failed: 0 };
let done = 0;

for (const { video, highlights } of work) {
    if (done >= limit) {
        break;
    }
    const youtubeId = youtubeIdOf(video.url);
    const page = await context.newPage();
    try {
        for (const highlight of highlights) {
            if (done >= limit) {
                break;
            }
            done += 1;
            const seconds = pictureSeconds(highlight);
            const label = `[${done}/${total}] video ${video.id}, highlight ${highlight.id} at ${seconds} s`;
            try {
                const frame = await takeFrame(page, youtubeId, seconds);
                if (frame === "blocked") {
                    await callApi("PUT", `/videos/${video.id}/frames-blocked`);
                    counts.blocked += 1;
                    report(`${label}: protected video, marked`);
                    break;
                }
                if (frame === "empty") {
                    counts.failed += 1;
                    report(`${label}: failed (only empty frames)`);
                    continue;
                }
                await callApi("PUT", `/videos/${video.id}/highlights/${highlight.id}/image`, { image: frame.split(",")[1] });
                counts.saved += 1;
                report(`${label}: saved`);
            } catch (error) {
                counts.failed += 1;
                report(`${label}: failed (${error.message.split("\n")[0]})`);
            }
        }
    } finally {
        await page.close();
    }
}

await browser.close();
report(`Done: ${counts.saved} saved, ${counts.blocked} protected videos marked, ${counts.failed} failed.`);
