import type { Scene } from "./scenes";

/** What the user prepared for one video and has not sent yet. */
export type VideoDraft = {
    scenes: Scene[];
    /**
     * Members in the video, chosen in the overlay so a scene offers only them
     * (e.g. 4 instead of all 24). Null until the user chooses.
     */
    memberIds: number[] | null;
};

const EMPTY_DRAFT: VideoDraft = { scenes: [], memberIds: null };

/**
 * Drafts are kept per video until they are sent, so a reload or a closed tab
 * loses nothing.
 */
export type DraftStore = {
    load(youtubeId: string): Promise<VideoDraft>;
    save(youtubeId: string, draft: VideoDraft): Promise<void>;
};

function draftKey(youtubeId: string): string {
    return `scenes:${youtubeId}`;
}

function isEmpty(draft: VideoDraft): boolean {
    return draft.scenes.length === 0 && draft.memberIds === null;
}

export const chromeDraftStore: DraftStore = {
    async load(youtubeId) {
        const key = draftKey(youtubeId);
        const stored = (await chrome.storage.local.get(key))[key];
        // The first version kept only the list of scenes.
        if (Array.isArray(stored)) {
            return { scenes: stored as Scene[], memberIds: null };
        }
        if (typeof stored === "object" && stored !== null) {
            return { ...EMPTY_DRAFT, ...(stored as Partial<VideoDraft>) };
        }
        return EMPTY_DRAFT;
    },
    async save(youtubeId, draft) {
        const key = draftKey(youtubeId);
        // Sent videos leave nothing behind.
        if (isEmpty(draft)) {
            await chrome.storage.local.remove(key);
            return;
        }
        await chrome.storage.local.set({ [key]: draft });
    },
};
