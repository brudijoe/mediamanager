import { loadBaseUrl, normalizeBaseUrl, originPattern, saveBaseUrl } from "./lib/settings";

const form = document.querySelector<HTMLFormElement>("#settings")!;
const input = document.querySelector<HTMLInputElement>("#base-url")!;
const message = document.querySelector<HTMLElement>("#message")!;

function showMessage(text: string, kind: "error" | "success") {
    message.textContent = text;
    message.dataset.kind = kind;
}

void loadBaseUrl().then((baseUrl) => {
    input.value = baseUrl;
});

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const baseUrl = normalizeBaseUrl(input.value);
    if (!baseUrl) {
        showMessage("Enter an address starting with http:// or https://.", "error");
        return;
    }
    // Chrome only shows the permission prompt during the click, so ask before anything awaits.
    chrome.permissions.request({ origins: [originPattern(baseUrl)] })
        .then(async (granted) => {
            if (!granted) {
                showMessage("Without access the extension cannot reach Mediamanager.", "error");
                return;
            }
            await saveBaseUrl(baseUrl);
            input.value = baseUrl;
            showMessage(`Saved. Scenes go to ${baseUrl}.`, "success");
        })
        .catch((error: unknown) => {
            showMessage(error instanceof Error ? error.message : "Could not save the address.", "error");
        });
});
