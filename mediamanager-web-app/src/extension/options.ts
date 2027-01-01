import { errorText } from "./lib/error-text";
import { ADDRESS_PRESETS, loadBaseUrl, normalizeBaseUrl, originPattern, saveBaseUrl } from "./lib/settings";

const form = document.querySelector<HTMLFormElement>("#settings")!;
const input = document.querySelector<HTMLInputElement>("#base-url")!;
const message = document.querySelector<HTMLElement>("#message")!;
const presets = document.querySelector<HTMLElement>("#presets")!;
const version = document.querySelector<HTMLElement>("#version")!;

// The build counts it from the commits (scripts/extension-version.mjs), e.g. "1.3.0".
version.textContent = `Version ${chrome.runtime.getManifest().version}`;

function showMessage(text: string, kind: "error" | "success") {
    message.textContent = text;
    message.dataset.kind = kind;
}

void loadBaseUrl().then((baseUrl) => {
    input.value = baseUrl;
});

function saveAddress(address: string) {
    const baseUrl = normalizeBaseUrl(address);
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
            showMessage(errorText(error, "Could not save the address."), "error");
        });
}

for (const preset of ADDRESS_PRESETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = preset.label;
    button.title = preset.baseUrl;
    button.addEventListener("click", () => saveAddress(preset.baseUrl));
    presets.append(button);
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveAddress(input.value);
});
