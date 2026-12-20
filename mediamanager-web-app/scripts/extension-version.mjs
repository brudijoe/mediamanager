// The Chrome extension's version, counted from the commits, so chrome://extensions shows which
// build is loaded. The commit that added this file is 1.0.0; every later commit that changes a
// file of the extension's bundles raises it like Semantic Versioning, read from the commit type
// (COMMIT_CONVENTION.md): a breaking change (`!`) the major, `feat` the minor, anything else the
// patch number. Merges are skipped, their commits count on their own.
import { execFileSync } from "node:child_process";

export const FIRST_VERSION = "1.0.0";

/** "major", "minor" or "patch": how much a commit with this subject raises the version. */
export function bumpOf(subject) {
    const match = /^(\w+)(\([^)]*\))?(!)?:/.exec(subject);
    if (match?.[3]) {
        return "major";
    }
    if (match?.[1] === "feat") {
        return "minor";
    }
    return "patch";
}

/** The version after a commit with this subject, e.g. "1.2.3" → "1.3.0" for a feat. */
export function nextVersion(version, subject) {
    const [major, minor, patch] = version.split(".").map(Number);
    const bump = bumpOf(subject);
    if (bump === "major") {
        return `${major + 1}.0.0`;
    }
    if (bump === "minor") {
        return `${major}.${minor + 1}.0`;
    }
    return `${major}.${minor}.${patch + 1}`;
}

/** The version after these commits (oldest first), starting at 1.0.0. */
export function versionFromSubjects(subjects) {
    let version = FIRST_VERSION;
    for (const subject of subjects) {
        version = nextVersion(version, subject);
    }
    return version;
}

function git(repoRoot, args) {
    return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
}

/** The version for a build of these files (paths from the repository root), e.g. "1.3.0". */
export function extensionVersion(repoRoot, files) {
    const self = "mediamanager-web-app/scripts/extension-version.mjs";
    const start = git(repoRoot, ["log", "--diff-filter=A", "--format=%H", "--", self]);
    let subjects = [];
    // Before that commit exists, the extension is still 1.0.0.
    if (start) {
        const log = git(repoRoot, ["log", "--reverse", "--no-merges", "--format=%s", `${start}..HEAD`, "--", ...files]);
        subjects = log.split("\n").filter(Boolean);
    }
    return versionFromSubjects(subjects);
}
