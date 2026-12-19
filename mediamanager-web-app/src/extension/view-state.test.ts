import { describe, expect, it } from "vitest";
import { announceDataChange, getView, sendCommand, subscribeToDataChanges, subscribeToCommands, subscribeToView, updateView, type SceneCommand } from "./view-state";

describe("view state", () => {
    it("tells the overlay and the buttons about changes", () => {
        const seen: boolean[] = [];
        const unsubscribe = subscribeToView(() => seen.push(getView().open));

        updateView({ open: true });
        unsubscribe();
        updateView({ open: false });

        expect(seen).toEqual([true]);
        expect(getView()).toEqual({ open: false, recording: false });
    });

    it("passes commands on to their listeners", () => {
        const commands: SceneCommand[] = [];
        const unsubscribe = subscribeToCommands((command) => commands.push(command));

        sendCommand("start");
        unsubscribe();
        sendCommand("end");

        expect(commands).toEqual(["start"]);
    });

    it("tells the overlay when the server reported a change", () => {
        let count = 0;
        const unsubscribe = subscribeToDataChanges(() => count++);

        announceDataChange();
        unsubscribe();
        announceDataChange();

        expect(count).toBe(1);
    });
});
