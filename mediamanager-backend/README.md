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

The API listens on `http://localhost:3000`. It exposes `/health`, `/artists`,
and `/links`. Artists can have an optional genre and saved videos are assigned
to a main artist. Artist members have searchable aliases and an active/former
roster status. When a video is added, the backend attempts to fetch its title
and YouTube channel name, following the metadata approach used by Subchecker.
Existing category tables remain in the database schema so applying updates does
not delete previously saved category data; categories are no longer part of the
active API or frontend.

Keep `.env` private and commit only `.env.example`.
