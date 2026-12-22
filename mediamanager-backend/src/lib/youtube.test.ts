import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getYouTubeTimestampSeconds, getYouTubeVideoId } from './youtube.js';

describe('YouTube links', () => {
    it('recognizes common YouTube video URLs', () => {
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://youtu.be/wfaL-baiNUo'), 'wfaL-baiNUo');
        assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=F4hDOZJ3Q2s'), 'F4hDOZJ3Q2s');
        assert.equal(getYouTubeVideoId('https://example.com/video'), null);
    });

    it('extracts timestamps from YouTube URLs', () => {
        assert.equal(
            getYouTubeTimestampSeconds('https://www.youtube.com/watch?v=wfaL-baiNUo&t=2283s'),
            2283,
        );
        assert.equal(
            getYouTubeTimestampSeconds('https://youtu.be/wfaL-baiNUo?t=38m3s'),
            2283,
        );
        assert.equal(
            getYouTubeTimestampSeconds('https://youtube.com/watch?v=wfaL-baiNUo#t=1h2m5s'),
            3725,
        );
        assert.equal(getYouTubeTimestampSeconds('https://youtube.com/watch?v=wfaL-baiNUo&t=bad'), null);
    });
});
