import type { TagGroup } from "@/lib/tag-groups";
import { describe, expect, it } from "vitest";
import type { ReactElement } from "react";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createApi, type Transport } from "../lib/api";
import type { Scene } from "../lib/scenes";
import type { DraftStore, VideoDraft } from "../lib/storage";
import type { ApiRequest } from "../lib/forward";
import type { Artist, Video } from "../lib/types";
import { createArtist, createFakeBackend, createVideo, SAVED_PICTURE } from "../testing/fake-backend";
import type { SceneCommand } from "../view-state";
import type { Player, TimelineRange } from "./player";
import { ScenesOverlay } from "./scenes-overlay";
import { createOverlayQueryClient, reloadOverlayData } from "../lib/query-client";
import { makeChannel } from "@/testing/msw/artists";
import { renderWithQueryClient } from "@/testing/render-with-query-client";

/** Renders with the YouTube page's query setup (overlay-app.tsx): no retries, no reload on its own. */
function renderOverlay(ui: ReactElement) {
    return renderWithQueryClient(ui, createOverlayQueryClient());
}

const triples = createArtist(1, "tripleS", [
    { id: 1, name: "ChaeWon" },
    { id: 4, name: "HaYeon" },
    { id: 5, name: "SeoYeon" },
]);

function createStore(initial: VideoDraft) {
    const saved = { draft: initial };
    const store: DraftStore = {
        load: async () => saved.draft,
        save: async (_id: string, draft: VideoDraft) => {
            saved.draft = draft;
        },
    };
    return { store, saved };
}

/** Replaces the time in the field named "Start" or "End" and applies it with Enter. */
async function typeTime(user: ReturnType<typeof userEvent.setup>, container: HTMLElement, name: string, time: string) {
    const field = within(container).getByRole("textbox", { name });
    await user.clear(field);
    await user.type(field, `${time}{Enter}`);
}

/** A frame as the player gives it; the image itself does not matter here. */
const FRAME = "data:image/webp;base64,UklGRg==";

function createPlayer(time = 565) {
    const listeners = new Set<() => void>();
    function setPaused(paused: boolean) {
        player.paused = paused;
        listeners.forEach((listener) => listener());
    }
    const player = {
        time,
        paused: false,
        ranges: [] as TimelineRange[],
        playedRange: null as [number, number | null] | null,
        played: 0,
        currentTime: () => player.time,
        /** The video's length; 20 minutes, so the times need no hour boxes. */
        durationSeconds: 1200 as number | null,
        duration: () => player.durationSeconds,
        play: () => {
            player.played++;
            setPaused(false);
        },
        playRange: (start: number, end: number | null) => {
            player.playedRange = [start, end];
            setPaused(false);
        },
        /** The end of the part that was played on without a jump. */
        resumedUntil: null as number | null,
        resumeRange: (end: number | null) => {
            player.resumedUntil = end;
            setPaused(false);
        },
        pause: () => {
            setPaused(true);
        },
        isPaused: () => player.paused,
        /** The video moved on, like YouTube's "timeupdate". */
        moveTo: (seconds: number) => {
            player.time = seconds;
            listeners.forEach((listener) => listener());
        },
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        showRanges: (ranges: TimelineRange[]) => {
            player.ranges = ranges;
        },
        /** What "captureFrame" returns; null like during an ad. */
        frame: FRAME as string | null,
        captureFrame: () => player.frame,
        /** What "framesBlocked" returns; true like for a protected video. */
        blocked: false,
        framesBlocked: () => player.blocked,
    };
    return player satisfies Player;
}

type SetupOptions = {
    /** Keywords that are not only for artists. */
    keywordGroups?: Record<string, TagGroup[]>;
    videos?: Video[];
    scenes?: Scene[];
    open?: boolean;
    artists?: Artist[];
    /** Every request with this method fails with the message (e.g. the database is offline). */
    failing?: { method: ApiRequest["method"]; error: string; path?: RegExp };
};

function setup({
    videos = [createVideo({ artistId: 1, artistName: "tripleS" })], scenes = [], open = true, artists = [triples], failing, keywordGroups,
}: SetupOptions = {}) {
    const backend = createFakeBackend({ videos, artists, keywords: ["bickering", "funny"], keywordGroups });
    const transport: Transport = async (request) => {
        const pathFails = !failing?.path || failing.path.test(request.path);
        if (failing && request.method === failing.method && pathFails) {
            return { status: 503, body: { error: failing.error } };
        }
        return backend.transport(request);
    };
    const { store, saved } = createStore({ scenes, memberIds: null });
    const player = createPlayer();
    const recording: boolean[] = [];
    const events = { closed: false, ended: 0 };
    let listener: (command: SceneCommand) => void = () => {};
    renderOverlay(
        <ScenesOverlay
            youtubeId="hOavoHSG7qc"
            api={createApi(transport)}
            store={store}
            player={player}
            subscribeToCommands={(next) => {
                listener = next;
                return () => {};
            }}
            open={open}
            onClose={() => {
                events.closed = true;
            }}
            onSceneEnded={() => {
                events.ended++;
            }}
            onRecordingChange={(value) => recording.push(value)}
            appUrl="http://localhost:5173"
        />,
    );
    return { backend, saved, player, recording, events, command: (command: SceneCommand) => listener(command) };
}

function videoWithHighlight(): Video {
    return createVideo({
        artistId: 1,
        artistName: "tripleS",
        highlights: [{
            id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
            keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
        }],
    });
}

/** Opens a panel with its button in the header; returns the panel's content where it is a group. */
async function openPanel(name: "Video" | "Highlights"): Promise<HTMLElement> {
    await userEvent.click(await screen.findByRole("button", { name: new RegExp(`^${name}`) }));
    if (name === "Video") {
        return screen.getByRole("group", { name: "Video details" });
    }
    return document.body;
}

/** Opens a detail of the video, a scene or an edited highlight with its button; the button starts with the title. */
async function openSection(container: HTMLElement, title: string) {
    await userEvent.click(within(container).getByRole("button", { name: new RegExp(`^${title}`) }));
}

const scene: Scene = { id: "a", start: 565, end: 590, description: "", rating: null, memberIds: [], keywords: [], image: null };

describe("ScenesOverlay", () => {
    it("shows no status or artist in the header for a saved video", async () => {
        setup();

        expect(await screen.findByRole("button", { name: "Highlights (0)" })).toBeInTheDocument();
        const header = screen.getByRole("heading", { name: "Mediamanager" }).closest("header") as HTMLElement;
        expect(within(header).queryByText(/Watching|tripleS|Not saved yet/)).not.toBeInTheDocument();
    });

    it("starts a scene with the overlay closed, then pauses and opens it once the scene ends", async () => {
        const { player, command, saved, recording, events } = setup({ open: false });
        await expect.poll(() => recording.length).toBeGreaterThan(0);

        command("start");
        await expect.poll(() => recording.at(-1)).toBe(true);
        expect(events.closed).toBe(true);
        expect(player.played).toBe(1);
        expect(events.ended).toBe(0);
        expect(player.paused).toBe(false);
        player.time = 590;
        command("end");

        await expect.poll(() => saved.draft.scenes).toMatchObject([{ start: 565, end: 590, image: FRAME }]);
        expect(events.ended).toBe(1);
        expect(player.paused).toBe(true);
        await expect.poll(() => recording.at(-1)).toBe(false);
        await expect.poll(() => player.ranges).toEqual([{ start: 565, end: 590, saved: false }]);
    });

    it("ignores an end without an open scene", async () => {
        const { command, saved, events, player } = setup({ scenes: [scene] });
        await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        command("end");

        expect(events.ended).toBe(0);
        expect(player.paused).toBe(false);
        expect(saved.draft.scenes).toEqual([scene]);
    });

    it("sends the control scene as a highlight with members and keywords", async () => {
        const user = userEvent.setup();
        const { backend, saved } = setup({ scenes: [scene] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await screen.findByRole("button", { name: "Highlights (0)" });

        await user.click(within(row).getByRole("button", { name: "HaYeon" }));
        await user.click(within(row).getByRole("button", { name: "ChaeWon" }));
        await openSection(row, "Keywords");
        await user.click(within(row).getByRole("button", { name: "funny" }));
        await user.click(within(row).getByRole("button", { name: "bickering" }));
        await openSection(row, "Description");
        expect(within(row).getByRole("textbox", { name: "Description" })).toHaveAttribute("placeholder", "ChaeWon, HaYeon · funny, bickering");
        await user.click(screen.getByRole("button", { name: "Send 1 scene" }));

        expect(await screen.findByRole("button", { name: "Highlights (1)" })).toBeInTheDocument();
        expect(backend.videos[0].highlights).toMatchObject([
            { description: "ChaeWon, HaYeon · funny, bickering", positionSeconds: 565, endSeconds: 590, rating: null, keywords: ["funny", "bickering"] },
        ]);
        expect(backend.videos[0].highlights[0].members.map((member) => member.name)).toEqual(["ChaeWon", "HaYeon"]);
        await expect.poll(() => saved.draft).toEqual({ scenes: [], memberIds: null });
        expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    });

    it("offers all of the artist's members in each scene, not only those in the video", async () => {
        const user = userEvent.setup();
        const { backend, saved } = setup({ scenes: [scene] });
        // Scenes wait to be sent, so their panel is open.
        await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        expect(screen.getByRole("button", { name: /^Highlights/ })).toHaveAttribute("aria-expanded", "true");

        const details = await openPanel("Video");
        await user.click(within(details).getByRole("button", { name: "HaYeon" }));
        await user.click(within(details).getByRole("button", { name: "ChaeWon" }));
        await expect.poll(() => saved.draft.memberIds).toEqual([4, 1]);

        // Taken out by mistake: the same checkbox brings her back.
        await user.click(within(details).getByRole("button", { name: "ChaeWon" }));
        await user.click(within(details).getByRole("button", { name: "ChaeWon" }));

        await openPanel("Highlights");
        const row = screen.getByRole("listitem", { name: "Scene 09:25–09:50" });
        expect(within(row).getByRole("button", { name: "HaYeon" })).toBeInTheDocument();
        expect(within(row).getByRole("button", { name: "ChaeWon" })).toBeInTheDocument();
        expect(within(row).getByRole("button", { name: "SeoYeon" })).toBeInTheDocument();

        // The members in the video are added to it, also those no scene names, and so is a scene's member.
        await user.click(within(row).getByRole("button", { name: "SeoYeon" }));
        await user.click(screen.getByRole("button", { name: "Send 1 scene" }));
        await expect.poll(() => backend.videos[0].members.map((member) => member.name)).toEqual(["ChaeWon", "HaYeon", "SeoYeon"]);
        expect(backend.videos[0].highlights[0].members.map((member) => member.name)).toEqual(["SeoYeon"]);
    });

    it("lists the saved highlights and jumps to one", async () => {
        const user = userEvent.setup();
        const video = createVideo({
            artistId: 1,
            artistName: "tripleS",
            highlights: [{
                id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
                keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
            }],
        });
        const { player } = setup({ videos: [video] });

        await user.click(await screen.findByRole("button", { name: /^Highlights/ }));
        expect(screen.getByText("Mochiz bickering")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Play 09:25–09:50 from the start" }));

        expect(player.playedRange).toEqual([565, 590]);
        await user.click(screen.getByRole("button", { name: "Pause video" }));
        expect(player.paused).toBe(true);
        await user.click(screen.getByRole("button", { name: "Play video" }));
        expect(player.paused).toBe(false);
        expect(screen.getByRole("button", { name: "Pause video" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: /^Highlights/ }));
        expect(screen.queryByText("Mochiz bickering")).not.toBeInTheDocument();
    });

    it("deletes a saved highlight after asking in its row", async () => {
        const user = userEvent.setup();
        const video = createVideo({
            artistId: 1,
            artistName: "tripleS",
            highlights: [{
                id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
                keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
            }],
        });
        const { backend, player } = setup({ videos: [video] });
        await user.click(await screen.findByRole("button", { name: /^Highlights/ }));

        await user.click(screen.getByRole("button", { name: "Delete highlight 09:25–09:50" }));
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        expect(backend.videos[0].highlights).toHaveLength(1);

        await user.click(screen.getByRole("button", { name: "Delete highlight 09:25–09:50" }));
        await user.click(screen.getByRole("button", { name: "Delete highlight" }));

        expect(await screen.findByRole("button", { name: "Highlights (0)" })).toBeInTheDocument();
        expect(backend.videos[0].highlights).toEqual([]);
        await expect.poll(() => player.ranges).toEqual([]);
    });

    it("treats a highlight deleted in the app in the meantime as deleted", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [videoWithHighlight()] });
        await user.click(await screen.findByRole("button", { name: /^Highlights/ }));
        backend.videos[0].highlights = [];

        await user.click(screen.getByRole("button", { name: "Delete highlight 09:25–09:50" }));
        await user.click(screen.getByRole("button", { name: "Delete highlight" }));

        expect(await screen.findByRole("button", { name: "Highlights (0)" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("shows why a saved highlight could not be deleted", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()], failing: { method: "DELETE", error: "The database is unavailable." } });
        await user.click(await screen.findByRole("button", { name: /^Highlights/ }));

        await user.click(screen.getByRole("button", { name: "Delete highlight 09:25–09:50" }));
        await user.click(screen.getByRole("button", { name: "Delete highlight" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("The database is unavailable.");
    });

    it("collapses a scene to one line and expands it again", async () => {
        const user = userEvent.setup();
        setup({ scenes: [{ ...scene, description: "Mochiz bickering" }] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        await user.click(within(row).getByRole("button", { name: "Collapse scene" }));

        expect(row).toHaveTextContent("09:25–09:50 · Mochiz bickering");
        expect(within(row).queryByRole("textbox", { name: "Start" })).not.toBeInTheDocument();
        expect(within(row).queryByRole("textbox", { name: "Description" })).not.toBeInTheDocument();
        expect(within(row).getByRole("button", { name: "Play scene from the start" })).toBeInTheDocument();

        await user.click(within(row).getByRole("button", { name: "Expand scene" }));
        await openSection(row, "Description");
        expect(within(row).getByRole("textbox", { name: "Description" })).toHaveValue("Mochiz bickering");
    });

    it("reloads when the app deleted a highlight", async () => {
        const video = createVideo({
            artistId: 1,
            artistName: "tripleS",
            highlights: [{
                id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
                keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
            }],
        });
        const backend = createFakeBackend({ videos: [video], artists: [triples], keywords: [] });
        const player = createPlayer();
        const { queryClient } = renderOverlay(
            <ScenesOverlay
                youtubeId="hOavoHSG7qc"
                api={createApi(backend.transport)}
                store={createStore({ scenes: [], memberIds: null }).store}
                player={player}
                subscribeToCommands={() => () => {}}
                open
                onClose={() => {}}
            />,
        );
        await screen.findByRole("button", { name: "Highlights (1)" });

        backend.videos[0].highlights = [];
        await act(() => reloadOverlayData(queryClient));

        expect(await screen.findByRole("button", { name: "Highlights (0)" })).toBeInTheDocument();
        await expect.poll(() => player.ranges).toEqual([]);
    });

    it("shows a change made while the video's overlay was not shown when it comes back", async () => {
        const video = createVideo({ artistId: 1, artistName: "tripleS" });
        const backend = createFakeBackend({ videos: [video], artists: [triples], keywords: [] });
        const api = createApi(backend.transport);
        const store = createStore({ scenes: [], memberIds: null }).store;
        function overlayFor(youtubeId: string) {
            return (
                <ScenesOverlay
                    youtubeId={youtubeId}
                    api={api}
                    store={store}
                    player={createPlayer()}
                    subscribeToCommands={() => () => {}}
                    open
                    onClose={() => {}}
                />
            );
        }
        // content.tsx mounts the overlay anew for every video; the page keeps one cache.
        const { queryClient, rerender } = renderOverlay(overlayFor("hOavoHSG7qc"));
        await screen.findByRole("button", { name: "Highlights (0)" });
        rerender(overlayFor("other-video"));
        expect(await screen.findByText("Not saved yet")).toBeInTheDocument();

        backend.videos[0].highlights = [{
            id: 29, videoId: 71, description: "Mochiz bickering", positionSeconds: 565, endSeconds: 590, rating: null,
            keywords: [], members: [], imageFile: null, createdAt: "2026-12-19T10:00:00.000Z", updatedAt: "2026-12-19T10:00:00.000Z",
        }];
        await act(() => reloadOverlayData(queryClient));
        rerender(overlayFor("hOavoHSG7qc"));

        expect(await screen.findByRole("button", { name: "Highlights (1)" })).toBeInTheDocument();
    });

    it("saves a new video with the chosen artist", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [], scenes: [scene] });
        expect(await screen.findByText("Not saved yet")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Mediamanager" })).toHaveTextContent("MM");

        await openPanel("Video");
        await user.type(screen.getByRole("textbox", { name: "Artist" }), "trip");
        await user.click(screen.getByRole("button", { name: "tripleS" }));
        await openPanel("Highlights");
        const row = screen.getByRole("listitem", { name: "Scene 09:25–09:50" });
        await user.click(within(row).getByRole("button", { name: "HaYeon" }));
        await user.click(screen.getByRole("button", { name: "Send 1 scene" }));

        expect(await screen.findByRole("button", { name: "Highlights (1)" })).toBeInTheDocument();
        expect(backend.videos[0]).toMatchObject({ status: "watching", artistId: 1 });
    });

    it("keeps a scene without an end and says why", async () => {
        setup({ scenes: [{ ...scene, end: null }] });

        expect(await screen.findByText("Mark the end of the scene.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Send 0 scenes" })).toBeDisabled();
    });

    it("changes a time typed into the scene", async () => {
        const user = userEvent.setup();
        const { saved } = setup({ scenes: [scene] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        await typeTime(user, row, "Start", "9:20");

        await expect.poll(() => saved.draft.scenes[0].start).toBe(560);
        expect(await screen.findByRole("listitem", { name: "Scene 09:20–09:50" })).toBeInTheDocument();
    });

    it("moves a time by a second with the buttons and the arrow keys", async () => {
        const user = userEvent.setup();
        const { saved } = setup({ scenes: [scene] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        await user.click(within(row).getByRole("button", { name: "Start one second earlier" }));
        expect(await within(row).findByRole("textbox", { name: "Start" })).toHaveValue("09:24");
        await user.click(within(row).getByRole("button", { name: "End one second later" }));
        expect(within(row).getByRole("textbox", { name: "End" })).toHaveValue("09:51");

        await user.click(within(row).getByRole("textbox", { name: "Start" }));
        await user.keyboard("{ArrowUp}{ArrowUp}");
        expect(within(row).getByRole("textbox", { name: "Start" })).toHaveValue("09:26");

        await expect.poll(() => [saved.draft.scenes[0].start, saved.draft.scenes[0].end]).toEqual([566, 591]);
    });

    it("cannot move the end of a scene that has none yet", async () => {
        setup({ scenes: [{ ...scene, end: null }] });
        const row = await screen.findByRole("listitem", { name: /^Scene/ });

        expect(within(row).getByRole("button", { name: "End one second later" })).toBeDisabled();
        expect(within(row).getByRole("button", { name: "Start one second later" })).toBeEnabled();
    });

    it("marks a time that cannot be read", async () => {
        const user = userEvent.setup();
        setup({ scenes: [scene] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        await typeTime(user, row, "Start", "9:75");

        expect(within(row).getByRole("textbox", { name: "Start" })).toHaveAttribute("aria-invalid", "true");
    });

    it("keeps a typed time within the video's length", async () => {
        const user = userEvent.setup();
        const { saved, player } = setup({ scenes: [scene] });
        player.durationSeconds = 610;
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        // 19:59 would be after the end of the 10:10 video, so it becomes 10:10.
        await typeTime(user, row, "End", "19:59");

        await expect.poll(() => saved.draft.scenes[0].end).toBe(610);
    });

    it("sets a scene's start and end to the current time", async () => {
        const user = userEvent.setup();
        const { player } = setup({ scenes: [scene] });
        await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        player.time = 560.7;
        await user.click(screen.getByRole("button", { name: "Set start to current time" }));
        player.time = 600;
        await user.click(screen.getByRole("button", { name: "Set end to current time" }));

        expect(await screen.findByRole("listitem", { name: "Scene 09:20–10:00" })).toBeInTheDocument();
    });

    it("sends a typed description", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ scenes: [scene] });
        await screen.findByRole("button", { name: "Highlights (0)" });

        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await openSection(row, "Description");
        await user.type(within(row).getByRole("textbox", { name: "Description" }), "Mochiz bickering");
        await user.click(screen.getByRole("button", { name: "Send 1 scene" }));

        await expect.poll(() => backend.videos[0].highlights[0]?.description).toBe("Mochiz bickering");
    });

    it("fills a scene's description with its members and keywords, also as the placeholder", async () => {
        const user = userEvent.setup();
        setup({ scenes: [scene] });

        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await user.click(await within(row).findByRole("button", { name: "HaYeon" }));
        await openSection(row, "Keywords");
        await user.click(within(row).getByRole("button", { name: "funny" }));

        await openSection(row, "Description");
        const description = within(row).getByRole("textbox", { name: "Description" });
        expect(description).toHaveValue("HaYeon · funny");
        expect(description).toHaveAttribute("placeholder", "HaYeon · funny");
    });

    it("fills an emptied description with its placeholder on a click", async () => {
        const user = userEvent.setup();
        setup({ scenes: [scene] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await openSection(row, "Description");
        const description = within(row).getByRole("textbox", { name: "Description" });
        // Without members and keywords there is only the general "Highlight", which is no description.
        expect(within(row).queryByRole("button", { name: "Fill in suggested description" })).not.toBeInTheDocument();
        await openSection(row, "Members");
        await user.click(await within(row).findByRole("button", { name: "HaYeon" }));
        await openSection(row, "Description");
        await user.clear(description);

        await user.click(within(row).getByRole("button", { name: "Fill in suggested description" }));

        expect(description).toHaveValue("HaYeon");
        expect(description).toHaveFocus();
        expect(within(row).queryByRole("button", { name: "Fill in suggested description" })).not.toBeInTheDocument();
    });

    it("plays a scene from its start, pauses the video and plays on", async () => {
        const user = userEvent.setup();
        const { player } = setup({ scenes: [scene] });

        await user.click(await screen.findByRole("button", { name: "Play scene from the start" }));
        expect(player.playedRange).toEqual([565, 590]);
        act(() => player.moveTo(570.4));
        await user.click(screen.getByRole("button", { name: "Pause video" }));
        expect(player.paused).toBe(true);
        await user.click(screen.getByRole("button", { name: "Play video" }));
        expect(player.paused).toBe(false);
        // Played on without a jump, which would make the picture stutter.
        expect(player.resumedUntil).toBe(590);
        expect(player.playedRange).toEqual([565, 590]);
    });

    it("follows YouTube's own play button", async () => {
        const user = userEvent.setup();
        const { player } = setup({ scenes: [scene] });
        await user.click(await screen.findByRole("button", { name: "Play scene from the start" }));
        await screen.findByRole("button", { name: "Pause video" });

        act(() => player.pause());

        expect(screen.getByRole("button", { name: "Play video" })).toBeInTheDocument();
    });

    it("shows Pause only on the highlight that plays", async () => {
        const user = userEvent.setup();
        const video = videoWithHighlight();
        video.highlights.push({ ...video.highlights[0], id: 30, description: "Dance break", positionSeconds: 600, endSeconds: 620 });
        const { player } = setup({ videos: [video] });
        await user.click(await screen.findByRole("button", { name: /^Highlights/ }));
        await user.click(screen.getByRole("button", { name: "Play 10:00–10:20 from the start" }));
        act(() => player.moveTo(600));

        expect(screen.getAllByRole("button", { name: "Pause video" })).toHaveLength(1);
        expect(screen.getAllByRole("button", { name: "Play video" })).toHaveLength(1);
        const second = screen.getByText("Dance break").closest("li") as HTMLElement;
        expect(within(second).getByRole("button", { name: "Pause video" })).toBeInTheDocument();
    });

    it("plays another highlight from its start with its own play button", async () => {
        const user = userEvent.setup();
        const video = videoWithHighlight();
        video.highlights.push({ ...video.highlights[0], id: 30, description: "Dance break", positionSeconds: 600, endSeconds: 620 });
        const { player } = setup({ videos: [video] });
        await user.click(await screen.findByRole("button", { name: /^Highlights/ }));
        await user.click(screen.getByRole("button", { name: "Play 09:25–09:50 from the start" }));

        const second = screen.getByText("Dance break").closest("li") as HTMLElement;
        await user.click(within(second).getByRole("button", { name: "Play video" }));

        expect(player.playedRange).toEqual([600, 620]);
    });

    it("counts up where the video stands while a highlight plays", async () => {
        const user = userEvent.setup();
        const { player } = setup({ videos: [videoWithHighlight()] });
        await user.click(await screen.findByRole("button", { name: /^Highlights/ }));
        expect(screen.queryByText("09:25 / 09:50")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Play 09:25–09:50 from the start" }));
        expect(screen.getByText("09:25 / 09:50")).toBeInTheDocument();
        act(() => player.moveTo(579.6));
        expect(screen.getByText("09:39 / 09:50")).toBeInTheDocument();

        // A jump out of the highlight ends it as the one that plays.
        act(() => player.moveTo(700));
        expect(screen.queryByText(/ \/ 09:50/)).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Play video" })).toBeInTheDocument();
    });

    it("deletes a scene", async () => {
        const user = userEvent.setup();
        const { saved } = setup({ scenes: [scene] });

        await user.click(await screen.findByRole("button", { name: "Delete scene" }));

        expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
        await expect.poll(() => saved.draft.scenes).toEqual([]);
    });

    it("shows only its header while no panel is open, without an empty send row", async () => {
        setup();

        expect(await screen.findByRole("button", { name: "Highlights (0)" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Video" })).toHaveAttribute("aria-expanded", "false");
        expect(screen.getByRole("button", { name: /^Highlights/ })).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("group", { name: "Video details" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /^Send/ })).not.toBeInTheDocument();
    });

    it("says how to add the first highlight, still without a send row", async () => {
        setup();
        await screen.findByRole("button", { name: "Highlights (0)" });
        await openPanel("Highlights");

        expect(screen.getByText('No highlights yet. Mark one with "Start scene" next to play.')).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /^Send/ })).not.toBeInTheDocument();
    });

    it("sends a scene with its rating, which offers no skip", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ scenes: [scene] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await screen.findByRole("button", { name: "Highlights (0)" });

        await openSection(row, "Rating");
        const rating = within(row).getByRole("radiogroup", { name: "Rating" });
        expect(within(rating).queryByRole("radio", { name: "Skip" })).not.toBeInTheDocument();
        await user.click(within(rating).getByRole("radio", { name: "9" }));
        await user.click(screen.getByRole("button", { name: "Send 1 scene" }));

        expect(await screen.findByRole("button", { name: "Highlights (1)" })).toBeInTheDocument();
        expect(backend.videos[0].highlights[0]).toMatchObject({ rating: 9 });
    });

    it("changes the rating of a saved highlight in its row", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");

        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await openSection(editor, "Rating");
        await user.click(within(editor).getByRole("radio", { name: "8" }));
        await user.click(within(editor).getByRole("button", { name: "Save highlight" }));

        await waitFor(() => expect(backend.videos[0].highlights[0]).toMatchObject({ rating: 8 }));
    });

    it("says what helps against a jumping picture while a highlight is edited", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");

        const edit = await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" });
        expect(screen.queryByText(/highlight jumps/)).not.toBeInTheDocument();
        await user.click(edit);
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        expect(within(editor).getByText("Adjust start if highlight jumps")).toBeInTheDocument();

        // A problem with the times is more important and takes the line.
        await typeTime(user, editor, "Start", "9:55");
        expect(within(editor).queryByText(/highlight jumps/)).not.toBeInTheDocument();
    });

    it("opens an edited highlight with all details closed, and shows one at a time", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });

        expect(within(editor).getByRole("heading", { name: "Duration" })).toBeInTheDocument();
        for (const name of ["Members", "Rating", "Keywords", "Description", "Thumbnail"]) {
            expect(within(editor).getByRole("button", { name })).toHaveAttribute("aria-expanded", "false");
        }
        await openSection(editor, "Rating");
        expect(within(editor).getByRole("radio", { name: "8" })).toBeInTheDocument();
        await openSection(editor, "Description");
        expect(within(editor).queryByRole("radio", { name: "8" })).not.toBeInTheDocument();
        expect(within(editor).getByRole("textbox", { name: "Description" })).toBeInTheDocument();
        await openSection(editor, "Description");
        expect(within(editor).queryByRole("textbox", { name: "Description" })).not.toBeInTheDocument();
    });

    it("keeps the undo of a new thumbnail while other details are open or all are closed", async () => {
        const user = userEvent.setup();
        const { player } = setup({ scenes: [scene] });
        player.frame = FRAME;
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await openSection(row, "Thumbnail");
        await user.click(within(row).getByRole("button", { name: "Take thumbnail" }));

        await openSection(row, "Rating");
        await openSection(row, "Rating");
        await openSection(row, "Thumbnail");

        expect(within(row).getByRole("button", { name: "Undo new thumbnail" })).toBeInTheDocument();
    });

    it("edits a saved highlight in its row", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");

        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await typeTime(user, editor, "Start", "9:20");
        await openSection(editor, "Description");
        const description = within(editor).getByRole("textbox", { name: "Description" });
        await user.clear(description);
        await user.type(description, "Mochiz teasing");
        await user.click(within(editor).getByRole("button", { name: "Save highlight" }));

        expect(await screen.findByText("Mochiz teasing")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Play 09:20–09:50 from the start" })).toBeInTheDocument();
        expect(backend.videos[0].highlights[0]).toMatchObject({ positionSeconds: 560, description: "Mochiz teasing" });
    });

    it("sends a scene with its frame as the highlight's picture", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ scenes: [{ ...scene, image: FRAME }] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await openSection(row, "Thumbnail");
        expect(within(row).getByRole("img", { name: "Thumbnail of the scene" })).toHaveAttribute("src", FRAME);

        await user.click(await screen.findByRole("button", { name: "Send 1 scene" }));

        expect(await screen.findByRole("button", { name: "Highlights (1)" })).toBeInTheDocument();
        expect(backend.pictures.get(backend.videos[0].highlights[0].id)).toBe("UklGRg==");
    });

    it("takes the frame shown now as a scene's picture", async () => {
        const user = userEvent.setup();
        const { player, saved } = setup({ scenes: [scene] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await openSection(row, "Thumbnail");
        expect(within(row).getByText("No thumbnail yet.")).toBeInTheDocument();

        player.frame = null;
        await user.click(within(row).getByRole("button", { name: "Take thumbnail" }));
        expect(within(row).getByText(/No frame to take now/)).toBeInTheDocument();

        player.frame = FRAME;
        await user.click(within(row).getByRole("button", { name: "Take thumbnail" }));
        expect(within(row).queryByText(/No frame to take now/)).not.toBeInTheDocument();
        await expect.poll(() => saved.draft.scenes[0].image).toBe(FRAME);
        // Now there is one to replace.
        expect(within(row).getByRole("button", { name: "Replace thumbnail" })).toBeInTheDocument();
    });

    it("undoes a taken frame and brings back the scene's first one", async () => {
        const user = userEvent.setup();
        const { player, saved } = setup({ scenes: [{ ...scene, image: FRAME }] });
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await openSection(row, "Thumbnail");
        expect(within(row).queryByRole("button", { name: "Undo new thumbnail" })).not.toBeInTheDocument();

        player.frame = "data:image/webp;base64,b3RoZXI=";
        await user.click(within(row).getByRole("button", { name: "Replace thumbnail" }));
        await user.click(within(row).getByRole("button", { name: "Replace thumbnail" }));
        await expect.poll(() => saved.draft.scenes[0].image).toBe(player.frame);

        // The icon is shared with the app; the overlay has no tooltips.
        expect(within(row).getByRole("button", { name: "Undo new thumbnail" })).not.toHaveAttribute("title");
        await user.click(within(row).getByRole("button", { name: "Undo new thumbnail" }));

        await expect.poll(() => saved.draft.scenes[0].image).toBe(FRAME);
        expect(within(row).getByRole("img", { name: "Thumbnail of the scene" })).toHaveAttribute("src", FRAME);
        expect(within(row).queryByRole("button", { name: "Undo new thumbnail" })).not.toBeInTheDocument();
    });

    it("keeps a saved highlight's thumbnail when the new frame is undone", async () => {
        const user = userEvent.setup();
        const video = videoWithHighlight();
        video.highlights[0].imageFile = "highlights/old.webp";
        const { backend } = setup({ videos: [video] });
        await openPanel("Highlights");
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });

        await openSection(editor, "Thumbnail");
        await user.click(within(editor).getByRole("button", { name: "Replace thumbnail" }));
        expect(within(editor).getByRole("img", { name: "Thumbnail of the scene" })).toHaveAttribute("src", FRAME);
        await user.click(within(editor).getByRole("button", { name: "Undo new thumbnail" }));
        expect(await within(editor).findByRole("img", { name: "Thumbnail of the scene" })).toHaveAttribute("src", `data:image/webp;base64,${SAVED_PICTURE}`);
        await user.click(within(editor).getByRole("button", { name: "Save highlight" }));

        await waitFor(() => expect(screen.queryByRole("listitem", { name: "Edit highlight" })).not.toBeInTheDocument());
        expect(backend.pictures.has(29)).toBe(false);
        expect(backend.videos[0].highlights[0].imageFile).toBe("highlights/old.webp");
    });

    it("says that a protected video allows no picture, and marks the video when sending", async () => {
        const user = userEvent.setup();
        const { player, backend } = setup({ scenes: [scene] });
        player.blocked = true;
        player.frame = null;
        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        await openSection(row, "Thumbnail");
        expect(within(row).getByText("No thumbnail possible: protected video.")).toBeInTheDocument();
        expect(within(row).getByRole("button", { name: "Take thumbnail" })).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "Send 1 scene" }));
        await expect.poll(() => backend.videos[0].framesBlocked).toBe(true);
    });

    it("shows a saved highlight's thumbnail while editing it", async () => {
        const user = userEvent.setup();
        const video = videoWithHighlight();
        video.highlights[0].imageFile = "highlights/old.webp";
        setup({ videos: [video] });
        await openPanel("Highlights");

        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });

        await openSection(editor, "Thumbnail");
        expect(await within(editor).findByRole("img", { name: "Thumbnail of the scene" })).toHaveAttribute("src", `data:image/webp;base64,${SAVED_PICTURE}`);
        expect(within(editor).getByRole("button", { name: "Replace thumbnail" })).toBeInTheDocument();
    });

    it("says when the saved thumbnail cannot be loaded", async () => {
        const user = userEvent.setup();
        const video = videoWithHighlight();
        // The backend has no such file.
        video.highlights[0].imageFile = "highlights/old.webp";
        setup({ videos: [video], failing: { method: "GET", error: "Image not found.", path: /^\/images\// } });
        await openPanel("Highlights");

        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });

        await openSection(editor, "Thumbnail");
        expect(await within(editor).findByText("The saved thumbnail could not be loaded.")).toBeInTheDocument();
    });

    it("gives a saved highlight a new picture while editing it", async () => {
        const user = userEvent.setup();
        const video = videoWithHighlight();
        video.highlights[0].imageFile = "highlights/old.webp";
        const { backend } = setup({ videos: [video] });
        await openPanel("Highlights");

        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await openSection(editor, "Thumbnail");
        await user.click(within(editor).getByRole("button", { name: "Replace thumbnail" }));
        await user.click(within(editor).getByRole("button", { name: "Save highlight" }));

        await expect.poll(() => backend.pictures.get(29)).toBe("UklGRg==");
        expect(backend.videos[0].highlights[0].imageFile).not.toBe("highlights/old.webp");
    });

    it("brings back the saved description of a highlight while editing it", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");

        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await openSection(editor, "Description");
        const description = within(editor).getByRole("textbox", { name: "Description" });
        await user.clear(description);
        await user.click(within(editor).getByRole("button", { name: "Undo description changes" }));

        expect(description).toHaveValue("Mochiz bickering");
    });

    it("names a member in a saved highlight who is not in the video yet, and adds her to the video", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");

        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await openSection(editor, "Members");
        await user.click(within(editor).getByRole("button", { name: "HaYeon" }));
        await user.click(within(editor).getByRole("button", { name: "Save highlight" }));

        await waitFor(() => expect(screen.queryByRole("listitem", { name: "Edit highlight" })).not.toBeInTheDocument());
        expect(backend.videos[0].members.map((member) => member.name)).toEqual(["HaYeon"]);
        expect(backend.videos[0].highlights[0].members.map((member) => member.name)).toEqual(["HaYeon"]);
    });

    it("keeps a saved highlight as it was when editing is cancelled", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await openSection(editor, "Description");
        await user.type(within(editor).getByRole("textbox", { name: "Description" }), " again");

        await user.click(within(editor).getByRole("button", { name: "Cancel" }));

        expect(screen.getByText("Mochiz bickering")).toBeInTheDocument();
        expect(screen.queryByRole("listitem", { name: "Edit highlight" })).not.toBeInTheDocument();
    });

    it("explains itself without tooltips", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));

        // A title shows only after waiting on hover; the overlay must be clear without it.
        expect(document.body.querySelectorAll("[title]")).toHaveLength(0);
        await openPanel("Video");
        expect(document.body.querySelectorAll("[title]")).toHaveLength(0);
    });

    it("plays the times being edited, to try a start a second earlier", async () => {
        const user = userEvent.setup();
        const { player } = setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });

        await user.click(within(editor).getByRole("button", { name: "Start one second earlier" }));
        await user.click(within(editor).getByRole("button", { name: "Play highlight from the start" }));

        expect(player.playedRange).toEqual([564, 590]);
        await user.click(within(editor).getByRole("button", { name: "Pause video" }));
        expect(player.paused).toBe(true);
    });

    it("cannot save a highlight whose end is before its start", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()] });
        await openPanel("Highlights");
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });

        await typeTime(user, editor, "End", "9:00");

        expect(within(editor).getByText("The end must be after the start.")).toBeInTheDocument();
        expect(within(editor).getByRole("button", { name: "Save highlight" })).toBeDisabled();
    });

    it("shows why a highlight could not be saved and keeps the changes", async () => {
        const user = userEvent.setup();
        setup({ videos: [videoWithHighlight()], failing: { method: "PATCH", error: "The database is unavailable." } });
        await openPanel("Highlights");
        await user.click(await screen.findByRole("button", { name: "Edit highlight 09:25–09:50" }));
        const editor = screen.getByRole("listitem", { name: "Edit highlight" });
        await openSection(editor, "Description");
        await user.type(within(editor).getByRole("textbox", { name: "Description" }), "!");

        await user.click(within(editor).getByRole("button", { name: "Save highlight" }));

        expect(await within(editor).findByText("The database is unavailable.")).toBeInTheDocument();
        expect(within(editor).getByRole("textbox", { name: "Description" })).toHaveValue("Mochiz bickering!");
    });

    it("closes a panel with its button, so only the header is left", async () => {
        const user = userEvent.setup();
        setup({ scenes: [scene] });
        await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });

        await user.click(screen.getByRole("button", { name: /^Highlights/ }));

        expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Send 1 scene" })).not.toBeInTheDocument();
    });

    it("opens the highlight details when a scene ends, so it can be filled in", async () => {
        const { player, command } = setup({ scenes: [{ ...scene, end: null }] });
        await openPanel("Video");
        expect(screen.queryByRole("listitem")).not.toBeInTheDocument();

        player.time = 590;
        command("end");

        expect(await screen.findByRole("listitem", { name: "Scene 09:25–09:50" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^Highlights/ })).toHaveAttribute("aria-expanded", "true");
    });

    it("closes with the close button", async () => {
        const user = userEvent.setup();
        const { events } = setup();

        await user.click(await screen.findByRole("button", { name: "Close Mediamanager" }));
        expect(events.closed).toBe(true);
    });

    it("closes with Escape", async () => {
        const user = userEvent.setup();
        const { events } = setup({ scenes: [scene] });

        const row = await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        await openSection(row, "Description");
        await user.click(within(row).getByRole("textbox", { name: "Description" }));
        await user.keyboard("{Escape}");
        expect(events.closed).toBe(true);
    });

    it("shows when Mediamanager cannot be reached", async () => {
        renderOverlay(
            <ScenesOverlay
                youtubeId="hOavoHSG7qc"
                api={createApi(async () => ({ status: 0, body: { error: "Mediamanager is not reachable." } }))}
                store={createStore({ scenes: [], memberIds: null }).store}
                player={createPlayer()}
                subscribeToCommands={() => () => {}}
                open
                onClose={() => {}}
            />,
        );

        expect(await screen.findByRole("alert")).toHaveTextContent("Mediamanager is not reachable.");
        expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    });

    it("loads once Mediamanager is back and the user tries again", async () => {
        const user = userEvent.setup();
        const backend = createFakeBackend({ videos: [], artists: [triples], keywords: [] });
        let reachable = false;
        renderOverlay(
            <ScenesOverlay
                youtubeId="hOavoHSG7qc"
                api={createApi(async (request) => {
                    if (!reachable) {
                        return { status: 0, body: { error: "Mediamanager is not reachable." } };
                    }
                    return backend.transport(request);
                })}
                store={createStore({ scenes: [], memberIds: null }).store}
                player={createPlayer()}
                subscribeToCommands={() => () => {}}
                open
                onClose={() => {}}
            />,
        );
        expect(await screen.findByRole("alert")).toHaveTextContent("Mediamanager is not reachable.");

        reachable = true;
        await user.click(screen.getByRole("button", { name: "Try again" }));

        expect(await screen.findByText("Not saved yet")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
});

describe("ScenesOverlay video details", () => {
    const artms = createArtist(2, "ARTMS", [{ id: 20, name: "HeeJin" }]);

    function detailsPanel(): Promise<HTMLElement> {
        return openPanel("Video");
    }

    it("saves a video as watched with members, rating, keywords and description", async () => {
        const user = userEvent.setup();
        const { backend } = setup();
        const panel = await detailsPanel();

        await user.click(within(panel).getByRole("button", { name: "HaYeon" }));
        await openSection(panel, "Status");
        expect(within(panel).getByRole("button", { name: "Watching" })).toBePressed();
        await user.click(within(panel).getByRole("button", { name: "Watched" }));
        expect(within(panel).getByRole("button", { name: "Watching" })).not.toBePressed();
        await openSection(panel, "Rating");
        await user.click(within(panel).getByRole("radio", { name: "9" }));
        await openSection(panel, "Keywords");
        await user.click(within(panel).getByRole("button", { name: "funny" }));
        await openSection(panel, "Description");
        await user.clear(within(panel).getByRole("textbox", { name: "Description" }));
        await user.type(within(panel).getByRole("textbox", { name: "Description" }), "Mochiz bickering");
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].status).toBe("watched");
        expect(backend.videos[0]).toMatchObject({ status: "watched", rating: 9, description: "Mochiz bickering", keywords: ["funny"] });
        expect(backend.videos[0].members.map((member) => member.name)).toEqual(["HaYeon"]);
    });

    it("knows the artist of an open video from its channel, without a search, and saves it", async () => {
        const user = userEvent.setup();
        const withChannel = { ...triples, youtubeChannels: [makeChannel({ id: 17, artistId: 1 })] };
        const { backend } = setup({ videos: [createVideo({ artistId: null, artistChannelId: 17 })], artists: [artms, withChannel] });
        const panel = await detailsPanel();

        expect(screen.queryByRole("textbox", { name: "Artist" })).not.toBeInTheDocument();
        await user.click(within(panel).getByRole("button", { name: "HaYeon" }));
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].artistId).toBe(1);
        expect(backend.videos[0].members.map((member) => member.name)).toEqual(["HaYeon"]);
    });

    it("asks for the artist of an open video whose channel belongs to none", async () => {
        setup({ videos: [createVideo({ artistId: null, artistChannelId: null })], artists: [artms, triples] });
        await detailsPanel();

        expect(screen.getByRole("textbox", { name: "Artist" })).toBeInTheDocument();
    });

    it("archives a video", async () => {
        const user = userEvent.setup();
        const { backend } = setup();
        const panel = await detailsPanel();

        await openSection(panel, "Status");
        await user.click(within(panel).getByRole("button", { name: "Archived" }));
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].status).toBe("archived");
    });

    it("saves a watched video without members, rating and description", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [createVideo({ artistId: 1, artistName: "tripleS" })] });
        const panel = await detailsPanel();
        await openSection(panel, "Status");
        await user.click(within(panel).getByRole("button", { name: "Watched" }));

        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].status).toBe("watched");
        expect(backend.videos[0]).toMatchObject({ status: "watched", rating: null, members: [], description: null });
        // Nothing is marked as missing.
        for (const name of ["Members", "Rating", "Description"]) {
            expect(within(panel).getByRole("button", { name })).not.toHaveClass("text-destructive");
        }
    });

    it("offers topics for a video of an Entertainment channel, like the app", async () => {
        setup({ videos: [createVideo({ entertainmentChannelId: 3 })], keywordGroups: { funny: ["topics"] } });
        const panel = await detailsPanel();

        await openSection(panel, "Topics");

        expect(within(panel).getByRole("button", { name: "funny" })).toBeInTheDocument();
        expect(within(panel).queryByRole("button", { name: "bickering" })).not.toBeInTheDocument();
    });

    it("offers moments for the scenes of an Entertainment video", async () => {
        const user = userEvent.setup();
        setup({ videos: [createVideo({ entertainmentChannelId: 3 })], scenes: [scene], keywordGroups: { funny: ["entertainment-highlights"] } });

        await user.click(await screen.findByRole("button", { name: "Moments" }));
        const moments = screen.getByRole("group", { name: "Moments" });
        expect(within(moments).getByRole("button", { name: "funny" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "bickering" })).not.toBeInTheDocument();
    });

    it("asks for no artist when the video's channel is in Entertainment", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [createVideo({ entertainmentChannelId: 3 })] });
        const panel = await detailsPanel();
        await openSection(panel, "Status");
        await user.click(within(panel).getByRole("button", { name: "Watched" }));

        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].status).toBe("watched");
    });

    it("keeps all details closed after saving", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [createVideo({ artistId: 1, artistName: "tripleS" })] });
        const panel = await detailsPanel();
        await user.click(within(panel).getByRole("button", { name: "Members" }));
        await openSection(panel, "Status");
        await user.click(within(panel).getByRole("button", { name: "To-Watch" }));
        await user.click(within(panel).getByRole("button", { name: /^Status/ }));

        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].status).toBe("to-watch");
        // The saved video builds the panel anew; it must not open the members again.
        const saved = screen.getByRole("group", { name: "Video details" });
        await waitFor(() => expect(within(saved).getByRole("button", { name: "Save video" })).toBeEnabled());
        for (const name of ["Members", "Status", "Rating", "Keywords"]) {
            expect(within(saved).getByRole("button", { name })).toHaveAttribute("aria-expanded", "false");
        }
    });

    it("skips the rating", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [createVideo({ artistId: 1, artistName: "tripleS", rating: 9 })] });
        const panel = await detailsPanel();

        await openSection(panel, "Rating");
        await user.click(within(panel).getByRole("radio", { name: "Skip" }));
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await waitFor(() => expect(backend.videos[0]).toMatchObject({ rating: null, skipped: true }));
    });

    it("shows the details as one row of names only, and opens one of them at a time", async () => {
        const user = userEvent.setup();
        setup({ videos: [createVideo({ artistId: 1, artistName: "tripleS", rating: 9, keywords: ["funny"] })] });
        const panel = await detailsPanel();

        // Every detail is optional, so the row shows no counts or values.
        expect(within(panel).getByRole("button", { name: "Members" })).toHaveAttribute("aria-expanded", "true");
        expect(within(panel).getByRole("button", { name: "Status" })).toBeInTheDocument();
        expect(within(panel).getByRole("button", { name: "Rating" })).toBeInTheDocument();
        expect(within(panel).getByRole("button", { name: "Keywords" })).toBeInTheDocument();
        expect(within(panel).getByRole("button", { name: "HaYeon" })).toBeInTheDocument();
        expect(within(panel).queryByRole("radio", { name: "9" })).not.toBeInTheDocument();

        await openSection(panel, "Rating");
        expect(within(panel).getByRole("radio", { name: "9" })).toBeChecked();
        expect(within(panel).queryByRole("button", { name: "HaYeon" })).not.toBeInTheDocument();
        await user.click(within(panel).getByRole("button", { name: "Members" }));
        expect(within(panel).getByRole("button", { name: "HaYeon" })).toBeInTheDocument();

        await user.click(within(panel).getByRole("button", { name: "Members" }));
        expect(within(panel).queryByRole("button", { name: "HaYeon" })).not.toBeInTheDocument();
        expect(within(panel).queryByRole("radio", { name: "9" })).not.toBeInTheDocument();
    });

    it("adds a video that is not in Mediamanager yet with its details", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [] });
        await openPanel("Video");
        await user.type(screen.getByRole("textbox", { name: "Artist" }), "trip");
        await user.click(screen.getByRole("button", { name: "tripleS" }));
        const panel = screen.getByRole("group", { name: "Video details" });

        await user.click(within(panel).getByRole("button", { name: "ChaeWon" }));
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        expect(await screen.findByRole("button", { name: "Highlights (0)" })).toBeInTheDocument();
        expect(backend.videos).toHaveLength(1);
        expect(backend.videos[0].members.map((member) => member.name)).toEqual(["ChaeWon"]);
    });

    it("asks for the artist before saving a new video as watched, and moves the focus there", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [] });
        const panel = await detailsPanel();
        await openSection(panel, "Status");
        await user.click(within(panel).getByRole("button", { name: "Watched" }));

        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        expect(within(panel).getByRole("alert")).toHaveTextContent("Choose the artist above.");
        expect(screen.getByRole("textbox", { name: "Artist" })).toHaveFocus();
        expect(backend.videos).toHaveLength(0);
    });

    it("adds an artist to a collaboration, whose members the scenes then offer", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ artists: [triples, artms], scenes: [scene] });
        await screen.findByRole("listitem", { name: "Scene 09:25–09:50" });
        const panel = await detailsPanel();

        await user.click(within(panel).getByRole("checkbox", { name: "Crossover / collaboration" }));
        await user.type(within(panel).getByRole("textbox", { name: "Add artist to the collaboration" }), "art");
        await user.click(within(panel).getByRole("button", { name: "ARTMS" }));
        await user.click(within(panel).getByRole("button", { name: "HeeJin" }));
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await openPanel("Highlights");
        const row = screen.getByRole("listitem", { name: "Scene 09:25–09:50" });
        expect(within(row).getByRole("button", { name: "HeeJin" })).toBeInTheDocument();
        await expect.poll(() => backend.videos[0].isCollaboration).toBe(true);
        expect(backend.videos[0].members.map((member) => member.name)).toEqual(["HeeJin"]);
    });

    it("removes an artist from the collaboration together with its members", async () => {
        const user = userEvent.setup();
        setup({ artists: [triples, artms] });
        const panel = await detailsPanel();
        await user.click(within(panel).getByRole("checkbox", { name: "Crossover / collaboration" }));
        await user.type(within(panel).getByRole("textbox", { name: "Add artist to the collaboration" }), "art");
        await user.click(within(panel).getByRole("button", { name: "ARTMS" }));
        await user.click(within(panel).getByRole("button", { name: "HeeJin" }));

        await user.click(within(panel).getByRole("button", { name: "Remove ARTMS" }));

        expect(within(panel).queryByRole("button", { name: "HeeJin" })).not.toBeInTheDocument();
        expect(within(panel).queryByRole("heading", { name: "ARTMS" })).not.toBeInTheDocument();
    });

    it("keeps only the artist's own members when the collaboration is switched off", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ artists: [triples, artms] });
        const panel = await detailsPanel();
        await user.click(within(panel).getByRole("button", { name: "HaYeon" }));
        await user.click(within(panel).getByRole("checkbox", { name: "Crossover / collaboration" }));
        await user.type(within(panel).getByRole("textbox", { name: "Add artist to the collaboration" }), "art");
        await user.click(within(panel).getByRole("button", { name: "ARTMS" }));
        await user.click(within(panel).getByRole("button", { name: "HeeJin" }));

        await user.click(within(panel).getByRole("checkbox", { name: "Crossover / collaboration" }));
        expect(within(panel).queryByRole("button", { name: "HeeJin" })).not.toBeInTheDocument();
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].members.map((member) => member.name)).toEqual(["HaYeon"]);
    });

    it("starts the description empty, with the YouTube title as the placeholder", async () => {
        setup();
        const panel = await detailsPanel();

        await openSection(panel, "Description");

        const description = within(panel).getByRole("textbox", { name: "Description" });
        expect(description).toHaveValue("");
        expect(description).toHaveAttribute("placeholder", "tripleS Mochiz");
        // Nothing saved, so nothing to restore.
        await userEvent.type(description, "Mochiz");
        expect(within(panel).queryByRole("button", { name: "Undo description changes" })).not.toBeInTheDocument();
    });

    it("brings back a description cleared by mistake", async () => {
        const user = userEvent.setup();
        const saved = "Jahresabschluss 2025, das war lustig";
        setup({ videos: [createVideo({ artistId: 1, artistName: "tripleS", description: saved })] });
        const panel = await detailsPanel();
        await openSection(panel, "Description");
        const description = within(panel).getByRole("textbox", { name: "Description" });
        expect(description).toHaveValue(saved);
        // Only after a change, so an unchanged description costs no line.
        expect(within(panel).queryByRole("button", { name: "Undo description changes" })).not.toBeInTheDocument();

        await user.clear(description);
        await user.click(within(panel).getByRole("button", { name: "Undo description changes" }));

        expect(description).toHaveValue(saved);
        expect(description).toHaveFocus();
        expect(within(panel).queryByRole("button", { name: "Undo description changes" })).not.toBeInTheDocument();
    });

    it("takes over the title of the only highlight as the description and saves it", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [videoWithHighlight()] });
        const panel = await detailsPanel();
        await openSection(panel, "Description");

        await user.click(within(panel).getByRole("button", { name: "Use highlight title" }));
        expect(within(panel).getByRole("textbox", { name: "Description" })).toHaveValue("Mochiz bickering");
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].description).toBe("Mochiz bickering");
    });

    it("saves a cleared description as none", async () => {
        const user = userEvent.setup();
        const { backend } = setup({ videos: [createVideo({ artistId: 1, artistName: "tripleS", description: "Mochiz" })] });
        const panel = await detailsPanel();
        await openSection(panel, "Description");

        await user.clear(within(panel).getByRole("textbox", { name: "Description" }));
        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        await expect.poll(() => backend.videos[0].description).toBeNull();
    });

    it("shows the keywords of highlights as set, but only changeable on the highlight", async () => {
        const video = videoWithHighlight();
        video.highlights[0].keywords = ["funny"];
        setup({ videos: [video] });
        const panel = await detailsPanel();
        await openSection(panel, "Keywords");

        const funny = within(panel).getByRole("button", { name: "funny" });
        expect(funny).toBePressed();
        expect(funny).toBeDisabled();
        expect(within(panel).getByText("Keywords of highlights are added automatically and can only be changed there.")).toBeInTheDocument();
    });

    it("leads to the video's page in Mediamanager when YouTube gave no date", async () => {
        setup({ videos: [createVideo({ artistId: 1, artistName: "tripleS", publishedAt: null })] });
        const panel = await detailsPanel();

        expect(within(panel).getByText("YouTube did not provide a publication date.")).toBeInTheDocument();
        expect(within(panel).getByRole("link", { name: "Open in Mediamanager" }))
            .toHaveAttribute("href", "http://localhost:5173/artists/triples/videos/unknown/71");
    });

    it("shows why the details could not be saved", async () => {
        const user = userEvent.setup();
        setup({ failing: { method: "PATCH", error: "The database is unavailable." } });
        const panel = await detailsPanel();

        await user.click(within(panel).getByRole("button", { name: "Save video" }));

        expect(await within(panel).findByRole("alert")).toHaveTextContent("The database is unavailable.");
    });
});

describe("ScenesOverlay background toggle", () => {
    it("lets the user keep the overlay solid", async () => {
        const user = userEvent.setup();
        const changes: boolean[] = [];
        const backend = createFakeBackend({ videos: [], artists: [triples], keywords: [] });
        const { store } = createStore({ scenes: [], memberIds: null });
        const { rerender } = renderOverlay(
            <ScenesOverlay
                youtubeId="hOavoHSG7qc"
                api={createApi(backend.transport)}
                store={store}
                player={createPlayer()}
                subscribeToCommands={() => () => {}}
                open
                onClose={() => {}}
                onSolidChange={(solid) => changes.push(solid)}
            />,
        );

        const toggle = screen.getByRole("button", { name: "Solid background" });
        expect(toggle).toHaveAttribute("aria-pressed", "false");
        await user.click(toggle);
        expect(changes).toEqual([true]);

        rerender(
            <ScenesOverlay
                youtubeId="hOavoHSG7qc"
                api={createApi(backend.transport)}
                store={store}
                player={createPlayer()}
                subscribeToCommands={() => () => {}}
                open
                onClose={() => {}}
                solid
                onSolidChange={(solid) => changes.push(solid)}
            />,
        );
        expect(screen.getByRole("button", { name: "Solid background" })).toHaveAttribute("aria-pressed", "true");
    });
});
