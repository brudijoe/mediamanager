import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:secret@mediamanager-db:5432/mediamanager';

test('reads a valid environment and defaults the port to 3000', () => {
    const env = readEnv({ DATABASE_URL });

    assert.equal(env.DATABASE_URL, DATABASE_URL);
    assert.equal(env.PORT, 3000);
});

test('accepts the variables the Pi sets', () => {
    const env = readEnv({
        DATABASE_URL,
        PORT: '3000',
        CORS_ORIGIN: 'http://raspberrypi:5174',
        NTFY_SERVER: 'https://ntfy.sh',
        NTFY_TOPIC: '',
        YOUTUBE_API_KEY: '',
    });

    assert.equal(env.PORT, 3000);
    assert.equal(env.CORS_ORIGIN, 'http://raspberrypi:5174');
});

test('rejects a missing DATABASE_URL', () => {
    assert.throws(() => readEnv({}), /DATABASE_URL/);
});

test('rejects a DATABASE_URL that is not a postgres URL', () => {
    assert.throws(
        () => readEnv({ DATABASE_URL: 'mysql://user@localhost/mediamanager' }),
        /postgres:\/\/ or postgresql:\/\//,
    );
});

test('rejects a port that is not a number', () => {
    assert.throws(() => readEnv({ DATABASE_URL, PORT: 'abc' }), /PORT/);
});

test('rejects a CORS_ORIGIN that is not a URL', () => {
    assert.throws(() => readEnv({ DATABASE_URL, CORS_ORIGIN: 'localhost:5173' }), /CORS_ORIGIN/);
});
