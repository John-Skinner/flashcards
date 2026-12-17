# Running the flash cards site at https://lane65.xyz

The site runs as three Docker containers on the computer that hosts lane65.xyz:

- **caddy** serves https://lane65.xyz and gets its certificate from Let's Encrypt.
- **app** is the Express server with the built React UI.
- **keycloak** handles sign-in with Google, at https://lane65.xyz/kc.

Everyone's decks are stored in `data/users/` next to this file.

## 1. Before you start

- A DNS **A record** for `lane65.xyz` (and `www.lane65.xyz` if you want it) points at that computer's public IP address.
- Ports **80** and **443** reach that computer (router port forwarding and firewall). Caddy needs port 80 to get the certificate.
- Docker with the Compose plugin is installed there.

## 2. Google sign-in

In Google Cloud Console, open APIs & Services > Credentials and edit the OAuth client (Web application):

- Add this **Authorized redirect URI**: `https://lane65.xyz/kc/realms/flashcards/broker/google/endpoint`
- On the OAuth consent screen, add `lane65.xyz` to **Authorized domains**.

## 3. Copy the project and set it up

Copy this folder to the server, leaving out `node_modules`, `dist` and `.env`, for example:

    rsync -av --exclude node_modules --exclude dist --exclude .env --exclude .idea ./ user@server:flashcards/

On the server:

    cd flashcards
    cp site.env.example .env
    # Fill in the blanks in .env: SESSION_SECRET, KEYCLOAK_CLIENT_SECRET,
    # KEYCLOAK_ADMIN_PASSWORD, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
    # Make secrets with: openssl rand -hex 32

## 4. Start it

    docker compose --profile site up -d --build

Then open https://lane65.xyz and sign in with Google. The first start takes a minute while Keycloak starts and Caddy gets the certificate.

To see what's happening: `docker compose --profile site logs -f`
To update after changing the code: run the same `up -d --build` command again.

## Moving existing users and decks

Decks are filed under each person's Keycloak user id. To keep the users and decks from another computer, copy both `data/users/` and the Keycloak volume:

    # On the old computer
    docker run --rm -v flashcards_keycloak-data:/v -v "$PWD":/out alpine tar czf /out/keycloak-data.tgz -C /v .
    # On the server, before the first start
    docker volume create flashcards_keycloak-data
    docker run --rm -v flashcards_keycloak-data:/v -v "$PWD":/in alpine tar xzf /in/keycloak-data.tgz -C /v

Keycloak only reads `keycloak/flashcards-realm.json` on its first start, so a copied volume still points at the old address. After starting, run once:

    sh keycloak/set-app-url.sh

## Notes

- The Keycloak admin console is at https://lane65.xyz/kc/admin, protected by the admin password in `.env`.
- Keycloak runs in its development mode with a built-in database, which is fine for a personal site. Back up the `flashcards_keycloak-data` volume and `data/users/` together.
- Local development is unchanged: `docker compose up -d` starts only Keycloak, then `pnpm start` (and `pnpm dev` for hot reload).
