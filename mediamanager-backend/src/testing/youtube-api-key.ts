import type { TestContext } from 'node:test';

// Sets or removes the YouTube Data API key for one test, so tests never depend
// on a key that happens to be exported in the developer's shell.
export function setYouTubeApiKey(t: TestContext, value: string | undefined) {
    const previousApiKey = process.env.YOUTUBE_API_KEY;
    if (value === undefined) {
        delete process.env.YOUTUBE_API_KEY;
    } else {
        process.env.YOUTUBE_API_KEY = value;
    }
    t.after(() => {
        if (previousApiKey === undefined) {
            delete process.env.YOUTUBE_API_KEY;
        } else {
            process.env.YOUTUBE_API_KEY = previousApiKey;
        }
    });
}
