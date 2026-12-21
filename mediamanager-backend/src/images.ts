import { Hono } from 'hono';
import { readStoredImage } from './lib/images.js';

const app = new Hono();

// Member, channel and highlight pictures, e.g. /images/members/<uuid>.jpg.
app.get('/:kind/:file', async (context) => {
    const image = await readStoredImage(`${context.req.param('kind')}/${context.req.param('file')}`);
    if (!image) {
        return context.json({ error: 'Picture not found.' }, 404);
    }

    return context.body(new Uint8Array(image.bytes), 200, {
        'Content-Type': image.contentType,
        // A changed picture gets a new file name, so this one never changes.
        'Cache-Control': 'public, max-age=31536000, immutable',
    });
});

export default app;
