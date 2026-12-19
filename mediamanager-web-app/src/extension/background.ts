import { forwardApiRequest, isApiRequest } from "./lib/forward";
import { createLiveConnection } from "./lib/live-connection";
import { DATA_CHANGED_MESSAGE, notifyTabs } from "./lib/notify-tabs";
import { BASE_URL_KEY, loadBaseUrl } from "./lib/settings";

const YOUTUBE_PATTERN = "https://www.youtube.com/*";

function hasAccess(pattern: string): Promise<boolean> {
    return chrome.permissions.contains({ origins: [pattern] });
}

async function findTabs(urlPattern: string): Promise<number[]> {
    const tabs = await chrome.tabs.query({ url: urlPattern });
    return tabs.flatMap((tab) => (tab.id === undefined ? [] : [tab.id]));
}

// --- Live updates (ADR 0016): the overlay on YouTube reloads after every change --

const live = createLiveConnection({
    baseUrl: loadBaseUrl,
    open: (url, handlers) => {
        const socket = new WebSocket(url);
        socket.onopen = handlers.onOpen;
        socket.onmessage = handlers.onMessage;
        socket.onclose = handlers.onClose;
        return socket;
    },
    onChange: () => {
        void notifyTabs(YOUTUBE_PATTERN, {
            findTabs,
            notify: (tabId) => chrome.tabs.sendMessage(tabId, { type: DATA_CHANGED_MESSAGE }),
        });
    },
});

// Runs every time Chrome starts the service worker (browser start, a message
// from the overlay, …), so a connection lost while it slept comes back.
void live.connect();

chrome.storage.onChanged.addListener((changes) => {
    if (BASE_URL_KEY in changes) {
        live.reconnect();
    }
});

// --- Requests from the overlay ------------------------------------------------

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (!isApiRequest(message)) {
        return false;
    }
    // Only the extension may talk to Mediamanager (the YouTube page would be
    // blocked by CORS), so the content script sends its requests through here.
    void forwardApiRequest(message, {
        baseUrl: loadBaseUrl,
        hasAccess,
        fetch: (input, init) => fetch(input, init),
    }).then(sendResponse);
    // Keeps the channel open for the answer.
    return true;
});

// --- Install and update -------------------------------------------------------

/**
 * Chrome puts content scripts only into pages loaded after the extension, so
 * open YouTube tabs would have no working overlay until the user reloads them.
 * Put fresh copies in; old ones from before a reload step aside (see content.tsx).
 */
async function injectIntoYouTubeTabs() {
    const tabIds = await findTabs(YOUTUBE_PATTERN);
    // A tab that is closing or shows an error page must not stop the others.
    await Promise.all(tabIds.map((tabId) => (
        chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] }).catch(() => {})
    )));
}

chrome.runtime.onInstalled.addListener((details) => {
    void injectIntoYouTubeTabs();
    // Versions before ADR 0016 registered a script on the Mediamanager pages; its file is gone.
    void chrome.scripting.unregisterContentScripts({ ids: ["mediamanager-app-bridge"] }).catch(() => {});
    // Chrome asks for access to Mediamanager on the options page, so show it right away.
    if (details.reason === "install") {
        void chrome.runtime.openOptionsPage();
    }
});
