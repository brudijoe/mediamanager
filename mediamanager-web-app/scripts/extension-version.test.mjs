import assert from "node:assert/strict";
import { test } from "node:test";
import { bumpOf, nextVersion, versionFromSubjects } from "./extension-version.mjs";

test("reads how much a commit raises the version from its type", () => {
    assert.equal(bumpOf("feat(ui): move the overlay freely"), "minor");
    assert.equal(bumpOf("fix(ui): sharp hand cursor"), "patch");
    assert.equal(bumpOf("refactor: split the overlay"), "patch");
    assert.equal(bumpOf("feat(api)!: make video rating optional"), "major");
    assert.equal(bumpOf("fix!: drop the old storage"), "major");
    // A subject outside the convention still changed the extension.
    assert.equal(bumpOf("Update the overlay"), "patch");
});

test("resets the lower numbers when a higher one rises", () => {
    assert.equal(nextVersion("1.2.3", "fix(ui): a"), "1.2.4");
    assert.equal(nextVersion("1.2.3", "feat(ui): a"), "1.3.0");
    assert.equal(nextVersion("1.2.3", "feat(ui)!: a"), "2.0.0");
});

test("starts at 1.0.0 and counts the commits oldest first", () => {
    assert.equal(versionFromSubjects([]), "1.0.0");
    assert.equal(versionFromSubjects(["fix(ui): a", "feat(ui): b", "fix(ui): c"]), "1.1.1");
});
