# Flash cards

A web app for making and studying text flash cards. Each person signs in with their Google account and keeps their own decks, as many as they like. Cards can be added one at a time or imported from text or a spreadsheet, and studied with flip, shuffle, and "still learning" / "got it" marks.

- **UI:** React, built with Vite (`client/`)
- **Server:** Node.js with Express (`index.mjs`)
- **Sign-in:** Keycloak, with Google as its identity provider
- **Storage:** one JSON file per user in `data/users/`

## Run it locally

Needs Node.js 24, pnpm and Docker.

    cp .env.example .env        # fill in the blanks
    docker compose up -d        # starts Keycloak on http://localhost:8080
    pnpm install
    pnpm build
    pnpm start                  # http://localhost:3000

For hot reload while working on the UI, run `pnpm dev` alongside `pnpm start` and open http://localhost:5173.

In Google Cloud Console, the OAuth client needs the redirect URI `http://localhost:8080/realms/flashcards/broker/google/endpoint`.

## Run it on a public server

`docker compose --profile site up -d --build` runs the app, Keycloak and Caddy (automatic HTTPS) together. See [DEPLOY.md](DEPLOY.md).

## Project layout

| Path | What it is |
| --- | --- |
| `client/` | React UI |
| `index.mjs` | Express server: sign-in, `/api/me`, `/api/cards` |
| `keycloak/` | Realm definition imported on first start, and helper scripts |
| `docker-compose.yml` | Keycloak for development; the whole site with `--profile site` |
| `Dockerfile` | Image for the app |
| `Caddyfile` | HTTPS reverse proxy for the public site |
| `.env.example`, `site.env.example` | Settings templates for local and public use |
