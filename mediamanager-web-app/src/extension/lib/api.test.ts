import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/api-error";
import { createApi, messageTransport } from "./api";

afterEach(() => {
    vi.unstubAllGlobals();
});

function stubBackground(answer: unknown) {
    const sent: unknown[] = [];
    vi.stubGlobal("chrome", {
        runtime: {
            sendMessage: async (message: unknown) => {
                sent.push(message);
                return answer;
            },
        },
    });
    return sent;
}

describe("messageTransport", () => {
    it("sends the request through the background", async () => {
        const sent = stubBackground({ status: 200, body: { keywords: [] } });

        expect(await createApi(messageTransport).getKeywords()).toEqual([]);
        expect(sent).toEqual([{ type: "api", method: "GET", path: "/keywords", body: undefined }]);
    });

    it("asks for a reload when the background does not answer (the extension was updated)", async () => {
        stubBackground(undefined);

        await expect(createApi(messageTransport).getKeywords()).rejects.toThrow("The extension was updated. Reload the page.");
    });
});

describe("createApi", () => {
    it("names the status when Mediamanager sends no error message", async () => {
        const api = createApi(async () => ({ status: 502, body: null }));

        const error = await api.getArtists().catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status: 502, message: "Mediamanager answered with status 502." });
    });
});
