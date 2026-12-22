import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Member and channel pictures are downloaded once and kept on the Pi, so they stay
// even when the source page changes or goes offline (docs/adr/0011-stored-member-and-channel-pictures.md).
// Highlight pictures are frames the extension took from the video (ADR 0027).
// Video thumbnails and album covers still load from YouTube.

export type ImageKind = 'members' | 'channels' | 'highlights';

export const imageKinds: ImageKind[] = ['members', 'channels', 'highlights'];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type ImageType = {
    extension: string;
    contentType: string;
    matches: (bytes: Buffer) => boolean;
};

// The type is read from the first bytes, not from the Content-Type header,
// so an error page sent as "image/jpeg" is not saved as a picture.
const imageTypes: ImageType[] = [
    {
        extension: 'jpg',
        contentType: 'image/jpeg',
        matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    },
    {
        extension: 'png',
        contentType: 'image/png',
        matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    },
    {
        extension: 'webp',
        contentType: 'image/webp',
        matches: (bytes) => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP',
    },
    {
        extension: 'gif',
        contentType: 'image/gif',
        matches: (bytes) => bytes.toString('ascii', 0, 4) === 'GIF8',
    },
];

/** A file name as writeImage creates it, e.g. "members/0b5e…-….jpg". Nothing else is served. */
const storedFilePattern = /^(members|channels|highlights)\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;

/** Thrown for links that do not lead to a usable picture. The message is shown to the user. */
export class ImageDownloadError extends Error {}

/** The type of a picture, read from its first bytes, or undefined when it is none we keep. */
function findImageType(bytes: Buffer): ImageType | undefined {
    return imageTypes.find((item) => item.matches(bytes));
}

/** Where the pictures are kept. In Docker this folder is a volume, so a new image keeps them. */
export function getImagesDir(): string {
    return path.resolve(process.env.IMAGES_DIR ?? 'data/images');
}

async function downloadImage(url: string): Promise<{ bytes: Buffer; type: ImageType }> {
    let response: Response;
    try {
        response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    } catch {
        throw new ImageDownloadError('The picture could not be loaded from this link.');
    }
    if (!response.ok) {
        throw new ImageDownloadError(`The picture could not be loaded from this link (${response.status}).`);
    }

    // The header is checked first, so a huge file is not read into memory at all.
    const announcedSize = Number(response.headers.get('content-length') ?? 0);
    if (announcedSize > MAX_IMAGE_BYTES) {
        throw new ImageDownloadError('The picture is larger than 5 MB.');
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_IMAGE_BYTES) {
        throw new ImageDownloadError('The picture is larger than 5 MB.');
    }

    const type = findImageType(bytes);
    if (!type) {
        throw new ImageDownloadError('This link does not lead to a JPEG, PNG, WebP or GIF picture.');
    }
    return { bytes, type };
}

/**
 * Keeps a picture on the Pi and returns the file name to save in the database.
 * Every picture gets a new name, so browsers can cache it forever.
 */
async function writeImage(kind: ImageKind, bytes: Buffer, type: ImageType): Promise<string> {
    const file = `${kind}/${randomUUID()}.${type.extension}`;
    const fullPath = path.join(getImagesDir(), file);

    await mkdir(path.dirname(fullPath), { recursive: true });
    // Written under another name first, so a half-written file is never served.
    await writeFile(`${fullPath}.partial`, bytes);
    await rename(`${fullPath}.partial`, fullPath);
    return file;
}

/** Downloads a picture and keeps it on the Pi. Returns the file name to save in the database. */
export async function downloadAndStoreImage(kind: ImageKind, url: string): Promise<string> {
    const { bytes, type } = await downloadImage(url);
    return writeImage(kind, bytes, type);
}

/**
 * Keeps a picture that was sent along, e.g. a frame the extension took from the
 * video. Returns the file name, or null when the bytes are no JPEG, PNG, WebP or GIF.
 */
export async function storeImage(kind: ImageKind, bytes: Buffer): Promise<string | null> {
    const type = findImageType(bytes);
    if (!type) {
        return null;
    }
    return writeImage(kind, bytes, type);
}

/** Removes a picture that is no longer used. A failure only leaves an unused file behind. */
export async function removeImage(file: string | null): Promise<void> {
    if (!file || !storedFilePattern.test(file)) {
        return;
    }
    try {
        await rm(path.join(getImagesDir(), file), { force: true });
    } catch (error) {
        console.error(`Could not remove the picture ${file}:`, error);
    }
}

/** Reads a stored picture for the browser, or null when the name is unknown. */
export async function readStoredImage(file: string): Promise<{ bytes: Buffer; contentType: string } | null> {
    // Also keeps "../" and other paths out of the images folder.
    if (!storedFilePattern.test(file)) {
        return null;
    }
    const extension = path.extname(file).slice(1);
    const type = imageTypes.find((item) => item.extension === extension)!;

    try {
        const bytes = await readFile(path.join(getImagesDir(), file));
        return { bytes, contentType: type.contentType };
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
            return null;
        }
        throw error;
    }
}

/** A stored picture with its size, e.g. { file: "members/0b5e….jpg", bytes: 48213 }. */
export type StoredImageFile = { kind: ImageKind; file: string; bytes: number };

/**
 * Every picture kept on the Pi, for the storage overview. Half-written files and anything
 * writeImage did not create are left out; a missing folder simply holds no pictures yet.
 */
export async function listStoredImages(): Promise<StoredImageFile[]> {
    const files: StoredImageFile[] = [];
    for (const kind of imageKinds) {
        let names: string[] = [];
        try {
            names = await readdir(path.join(getImagesDir(), kind));
        } catch (error) {
            if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
                continue;
            }
            throw error;
        }
        for (const name of names) {
            const file = `${kind}/${name}`;
            if (!storedFilePattern.test(file)) {
                continue;
            }
            const info = await stat(path.join(getImagesDir(), file));
            files.push({ kind, file, bytes: info.size });
        }
    }
    return files;
}
