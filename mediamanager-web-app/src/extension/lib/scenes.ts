import type { HighlightInput } from "./types";

/** A scene marked while watching. It becomes a highlight once it is sent to Mediamanager. */
export type Scene = {
    id: string;
    start: number;
    /** Null until the user marks the end. */
    end: number | null;
    description: string;
    /** 1 to 10 or none; a scene is never skipped (ADR 0026). */
    rating: number | null;
    memberIds: number[];
    keywords: string[];
    /**
     * A frame of the scene as a `data:` URL, sent as the highlight's picture (ADR 0027).
     * Null when the player gave none (an ad, DRM); drafts kept from before have none either.
     */
    image: string | null;
    /** Why sending failed, shown on the scene until the next attempt. */
    error?: string;
};

function newSceneId(): string {
    return crypto.randomUUID();
}

/**
 * Starts a scene at this second with the frame shown there; an open scene gets
 * this start and frame instead.
 */
export function startScene(scenes: Scene[], seconds: number, image: string | null, createId = newSceneId): Scene[] {
    const second = Math.max(0, Math.floor(seconds));
    const open = scenes.find((scene) => scene.end === null);
    if (open) {
        return updateScene(scenes, open.id, { start: second, image });
    }
    return [...scenes, { id: createId(), start: second, end: null, description: "", rating: null, memberIds: [], keywords: [], image }];
}

/** Ends the open scene at this second; nothing happens without one or before its start. */
export function endScene(scenes: Scene[], seconds: number): Scene[] {
    const second = Math.floor(seconds);
    const open = scenes.find((scene) => scene.end === null);
    if (!open || second <= open.start) {
        return scenes;
    }
    return updateScene(scenes, open.id, { end: second });
}

export function updateScene(scenes: Scene[], id: string, changes: Partial<Omit<Scene, "id">>): Scene[] {
    return scenes.map((scene) => {
        if (scene.id !== id) {
            return scene;
        }
        return { ...scene, ...changes };
    });
}

export function removeScene(scenes: Scene[], id: string): Scene[] {
    return scenes.filter((scene) => scene.id !== id);
}

/** Why the scene cannot be sent yet, or null when it can. */
export function sceneProblem(scene: Scene): string | null {
    if (scene.end === null) {
        return "Mark the end of the scene.";
    }
    if (scene.end <= scene.start) {
        return "The end must be after the start.";
    }
    return null;
}

export function toHighlightInput(scene: Scene): HighlightInput {
    return {
        description: scene.description.trim() || null,
        positionSeconds: scene.start,
        endSeconds: scene.end,
        // Drafts kept from before ratings existed have none.
        rating: scene.rating ?? null,
        memberIds: scene.memberIds,
        keywords: scene.keywords,
    };
}

/** Adds the value when it is missing and removes it when it is there. */
export function toggleItem<T>(items: T[], item: T): T[] {
    if (items.includes(item)) {
        return items.filter((existing) => existing !== item);
    }
    return [...items, item];
}
