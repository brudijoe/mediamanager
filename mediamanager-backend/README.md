# Mediamanager backend

## Configure the database

Create `.env` from the safe template and update the local database password:

```powershell
Copy-Item .env.example .env
```

The included Compose file starts PostgreSQL on host port `5433`. Start it and
initialize the schema:

```powershell
docker compose up -d db
npm install
npm run db:push
npm run dev
```

The API listens on `http://localhost:3000`. It exposes `/health` and the initial
`/links` endpoints. The `links` table deliberately contains only basic video
metadata for now; the data model can evolve as the media features are defined.

Keep `.env` private and commit only `.env.example`.
