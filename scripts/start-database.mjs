// Runs before `npm run dev`: starts Docker Desktop if it is not running yet and
// then the local PostgreSQL container. Failures only print a hint, because the
// backend waits for the database anyway and the frontend works without it.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const envFile = 'mediamanager-backend/.env';
const composeFile = 'mediamanager-backend/docker-compose.yml';
const dockerStartTimeoutSeconds = '120';

function docker(args, options = {}) {
    const result = spawnSync('docker', args, { stdio: 'inherit', ...options });
    return result.status === 0;
}

function isDockerRunning() {
    // `docker info` fails while the Docker engine is not running.
    return docker(['info'], { stdio: 'ignore' });
}

function startDatabase() {
    if (!isDockerRunning()) {
        console.log('Docker is not running, starting Docker Desktop…');
        const started = docker(['desktop', 'start', '--timeout', dockerStartTimeoutSeconds]);
        if (!started) {
            console.warn('Could not start Docker Desktop. Start it by hand; the backend waits for the database.');
            return;
        }
    }

    if (!existsSync(envFile)) {
        console.warn(`${envFile} is missing, so the database is not started. See "Database setup" in the README.`);
        return;
    }

    // Does nothing when the container is already running.
    const started = docker(['compose', '--env-file', envFile, '--file', composeFile, 'up', '-d', 'db']);
    if (!started) {
        console.warn('Could not start the database container; the backend waits for it.');
    }
}

startDatabase();
