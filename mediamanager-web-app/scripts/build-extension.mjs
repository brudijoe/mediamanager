// Builds the Chrome extension (src/extension/) into dist-extension/, the folder
// Chrome loads with "Load unpacked". `--watch` rebuilds on every change (then
// press the reload icon on chrome://extensions).
import { readFileSync, writeFileSync } from "node:fs";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright";
import { build } from "vite";
import { extensionVersion } from "./extension-version.mjs";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "dist-extension");
const watch = process.argv.includes("--watch");

// Chrome only takes PNG icons, so they are drawn from the app's favicon.
const ICON_SIZES = [16, 32, 48, 128];

async function drawIcons() {
    const svg = await readFile(path.join(root, "public/favicon.svg"), "utf8");
    await mkdir(path.join(outDir, "icons"), { recursive: true });
    const browser = await chromium.launch();
    try {
        // Dark, like the app: the favicon has lighter circles for dark mode.
        const page = await browser.newPage({ colorScheme: "dark" });
        for (const size of ICON_SIZES) {
            await page.setViewportSize({ width: size, height: size });
            await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
            await page.locator("svg").screenshot({ path: path.join(outDir, "icons", `icon-${size}.png`), omitBackground: true });
        }
    } finally {
        await browser.close();
    }
}

// The source files of every entry, from the repository root (e.g.
// "mediamanager-web-app/src/lib/video-details.ts"): the version counts the commits that changed
// one of them, also shared app code the overlay uses, but not the app's own pages.
const repoRoot = path.resolve(root, "..");
const sourcesByEntry = new Map();
const STATIC_FILES = "mediamanager-web-app/src/extension/static";

function sourceFiles(moduleIds) {
    const files = [];
    for (const id of moduleIds) {
        // Drop queries like "?inline" (CSS); skip packages and Vite's virtual modules.
        const file = path.resolve(id.split("?")[0]);
        if (file.startsWith(path.join(root, "src")) && !file.includes("node_modules")) {
            files.push(path.relative(repoRoot, file).split(path.sep).join("/"));
        }
    }
    return files;
}

// Writes the version into the manifest after every build, so `--watch` keeps it current too.
function writeVersion() {
    const files = new Set([STATIC_FILES]);
    for (const entryFiles of sourcesByEntry.values()) {
        for (const file of entryFiles) {
            files.add(file);
        }
    }
    const version = extensionVersion(repoRoot, [...files].sort());
    const manifestFile = path.join(outDir, "manifest.json");
    const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
    manifest.version = version;
    writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
}

function versionPlugin(entryName) {
    return {
        name: "extension-version",
        buildEnd() {
            sourcesByEntry.set(entryName, sourceFiles(this.getModuleIds()));
        },
        writeBundle() {
            // Every entry writes it; the last one has the files of all of them.
            writeVersion();
        },
    };
}

// Content scripts cannot be ES modules, so every entry is its own plain script.
const ENTRIES = ["background.ts", "content.tsx", "options.ts"];

function buildEntry(entry) {
    const name = path.parse(entry).name;
    return build({
        configFile: false,
        root,
        logLevel: "warn",
        plugins: [react(), tailwindcss(), versionPlugin(name)],
        resolve: { alias: { "@": path.join(root, "src") } },
        define: { "process.env.NODE_ENV": JSON.stringify(watch ? "development" : "production") },
        build: {
            outDir,
            emptyOutDir: false,
            copyPublicDir: false,
            minify: !watch,
            watch: watch ? {} : null,
            lib: {
                entry: path.join(root, "src/extension", entry),
                formats: ["iife"],
                name: `mediamanager_${name}`,
                fileName: () => `${name}.js`,
            },
        },
    });
}

await rm(outDir, { recursive: true, force: true });
await cp(path.join(root, "src/extension/static"), outDir, { recursive: true });
await drawIcons();
await Promise.all(ENTRIES.map(buildEntry));
