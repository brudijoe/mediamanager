import { originPattern } from "./settings";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/** What the content script asks the background to send to Mediamanager. */
export type ApiRequest = {
    type: "api";
    method: (typeof METHODS)[number];
    /** API path as in openapi.yaml, e.g. "/videos/youtube/abc". */
    path: string;
    body?: unknown;
    /**
     * The answer is a picture: a success comes back as `{ dataUrl }`, because a
     * message can carry no bytes and the YouTube page may not load it itself.
     */
    image?: boolean;
};

/** Status 0 means Mediamanager was not reached; `body.error` then says why. */
export type ApiResponse = {
    status: number;
    body: unknown;
};

type ForwardDependencies = {
    baseUrl: () => Promise<string>;
    hasAccess: (originPattern: string) => Promise<boolean>;
    fetch: typeof fetch;
};

export function isApiRequest(message: unknown): message is ApiRequest {
    if (typeof message !== "object" || message === null) {
        return false;
    }
    const request = message as Partial<ApiRequest>;
    return request.type === "api"
        && METHODS.includes(request.method as ApiRequest["method"])
        && typeof request.path === "string"
        && request.path.startsWith("/");
}

/** The picture as a `data:` URL, e.g. "data:image/webp;base64,UklGR…". */
async function toDataUrl(response: Response): Promise<string> {
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }
    const type = response.headers.get("Content-Type") ?? "image/webp";
    return `data:${type};base64,${btoa(binary)}`;
}

function notReached(error: string): ApiResponse {
    return { status: 0, body: { error } };
}

/**
 * Sends the request from the background, because only the extension, not the
 * YouTube page, may talk to Mediamanager.
 */
export async function forwardApiRequest(request: ApiRequest, dependencies: ForwardDependencies): Promise<ApiResponse> {
    const baseUrl = await dependencies.baseUrl();
    if (!(await dependencies.hasAccess(originPattern(baseUrl)))) {
        return notReached(`Allow access to ${baseUrl} in the extension options.`);
    }

    const init: RequestInit = { method: request.method };
    if (request.body !== undefined) {
        init.headers = { "Content-Type": "application/json" };
        init.body = JSON.stringify(request.body);
    }

    let response: Response;
    try {
        response = await dependencies.fetch(`${baseUrl}/api${request.path}`, init);
    } catch {
        return notReached(`Mediamanager is not reachable at ${baseUrl}. Is it running? The address can be changed in the extension options.`);
    }

    if (request.image && response.ok) {
        return { status: response.status, body: { dataUrl: await toDataUrl(response) } };
    }

    const text = await response.text();
    let body: unknown = null;
    if (text !== "") {
        try {
            body = JSON.parse(text);
        } catch {
            body = { error: `Mediamanager answered with status ${response.status}.` };
        }
    }
    return { status: response.status, body };
}
