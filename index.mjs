import express from 'express';
import session from 'express-session';
import * as oidc from 'openid-client';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';

/* ---------- configuration ----------
   Sign-in goes through Keycloak, which hands off to Google. See .env.example. */
function env(name, fallback) {
    const v = process.env[name] ?? fallback;
    if (v === undefined || v === '') {
        console.error(`Missing required environment variable ${name}. See .env.example.`);
        process.exit(1);
    }
    return v;
}

const port = Number(process.env.PORT || 3000);
const baseUrl = env('APP_BASE_URL', `http://localhost:${port}`).replace(/\/$/, '');
const issuer = env('KEYCLOAK_ISSUER', 'http://localhost:8080/realms/flashcards');
const clientId = env('KEYCLOAK_CLIENT_ID', 'flashcards');
const clientSecret = env('KEYCLOAK_CLIENT_SECRET');
const sessionSecret = env('SESSION_SECRET');
// Keycloak's alias for the Google identity provider. Set to empty to show Keycloak's own login page.
const idpHint = process.env.KEYCLOAK_IDP_HINT ?? 'google';
const redirectUri = baseUrl + '/auth/callback';

const dataDir = path.join(import.meta.dirname, 'data');
const usersDir = path.join(dataDir, 'users');
// Keycloak user ids (the token's "sub") become file names, so only allow a safe set of characters.
const USER_ID = /^[A-Za-z0-9_-]{1,128}$/;

/* ---------- OpenID Connect ----------
   Discovery runs on first use and is retried if Keycloak isn't reachable yet. */
let oidcConfig = null;

async function getOidc() {
    if (!oidcConfig) {
        const options = new URL(issuer).protocol === 'http:' ? {execute: [oidc.allowInsecureRequests]} : undefined;
        oidcConfig = await oidc.discovery(new URL(issuer), clientId, clientSecret, undefined, options);
    }
    return oidcConfig;
}

const app = express();
// Behind a reverse proxy (such as Caddy) that terminates HTTPS. A number means how many proxies to trust;
// Express treats a string as a list of addresses, so convert it.
if (process.env.TRUST_PROXY) {
    const t = process.env.TRUST_PROXY;
    app.set('trust proxy', /^\d+$/.test(t) ? Number(t) : t);
}

app.use(session({
    name: 'flashcards.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: baseUrl.startsWith('https:'),
        maxAge: 30 * 24 * 60 * 60 * 1000,
    },
}));
app.use(express.json({limit: '5mb'}));

// The React UI, built into dist/ by `pnpm build`.
const distDir = path.join(import.meta.dirname, 'dist');
app.use(express.static(distDir));
app.get('/', (req, res) => {
    res.status(503).type('text').send('The UI has not been built yet. Run `pnpm build`, then reload.');
});

/* ---------- sign in / sign out ---------- */
app.get('/auth/login', async (req, res, next) => {
    try {
        const config = await getOidc();
        const codeVerifier = oidc.randomPKCECodeVerifier();
        const state = oidc.randomState();
        const params = {
            redirect_uri: redirectUri,
            scope: 'openid profile email',
            code_challenge: await oidc.calculatePKCECodeChallenge(codeVerifier),
            code_challenge_method: 'S256',
            state,
        };
        if (idpHint) params.kc_idp_hint = idpHint;
        req.session.login = {codeVerifier, state};
        req.session.save(err => err ? next(err) : res.redirect(oidc.buildAuthorizationUrl(config, params).href));
    } catch (e) {
        console.error('Could not start sign-in:', e);
        res.status(502).send('Sign-in is unavailable right now. Is Keycloak running?');
    }
});

app.get('/auth/callback', async (req, res) => {
    const pending = req.session.login;
    if (!pending) return res.redirect('/');
    try {
        const config = await getOidc();
        const tokens = await oidc.authorizationCodeGrant(config, new URL(req.originalUrl, baseUrl), {
            pkceCodeVerifier: pending.codeVerifier,
            expectedState: pending.state,
        });
        const claims = tokens.claims();
        if (!claims?.sub || !USER_ID.test(claims.sub)) throw new Error('Unexpected subject in ID token');
        const user = {
            id: claims.sub,
            name: claims.name || claims.preferred_username || claims.email || 'You',
            email: claims.email || null,
        };
        // New session id after sign-in so an old cookie can't be reused to ride this session.
        req.session.regenerate(err => {
            if (err) {
                console.error('Could not start session:', err);
                return res.status(500).send('Sign-in failed. <a href="/auth/login">Try again</a>');
            }
            req.session.user = user;
            req.session.idToken = tokens.id_token;
            req.session.save(() => res.redirect('/'));
        });
    } catch (e) {
        console.error('Sign-in failed:', e);
        delete req.session.login;
        res.status(400).send('Sign-in failed. <a href="/auth/login">Try again</a>');
    }
});

app.get('/auth/logout', async (req, res) => {
    const idToken = req.session.idToken;
    req.session.destroy(async () => {
        res.clearCookie('flashcards.sid');
        try {
            const config = await getOidc();
            // Also end the Keycloak session, otherwise "Sign in" would log straight back in.
            res.redirect(oidc.buildEndSessionUrl(config, {
                post_logout_redirect_uri: baseUrl + '/',
                ...(idToken ? {id_token_hint: idToken} : {client_id: clientId}),
            }).href);
        } catch {
            res.redirect('/');
        }
    });
});

/* ---------- API ---------- */
function requireUser(req, res, next) {
    if (!req.session.user) return res.status(401).json({error: 'Not signed in'});
    next();
}

const userFile = req => path.join(usersDir, req.session.user.id + '.json');

app.get('/api/me', requireUser, (req, res) => {
    res.json(req.session.user);
});

// Load the signed-in user's decks. Returns 204 when they have nothing saved yet.
app.get('/api/cards', requireUser, async (req, res) => {
    try {
        const raw = await readFile(userFile(req), 'utf8');
        res.type('json').send(raw);
    } catch (e) {
        if (e.code === 'ENOENT') return res.status(204).end();
        console.error('Failed to read cards:', e);
        res.status(500).json({error: 'Could not read saved cards'});
    }
});

// Save all of the signed-in user's decks and cards.
app.put('/api/cards', requireUser, async (req, res) => {
    const d = req.body;
    if (!d || !Array.isArray(d.decks) || !d.decks.every(k => k && typeof k.id === 'string' && Array.isArray(k.cards))) {
        return res.status(400).json({error: 'Invalid flash card data'});
    }
    try {
        await mkdir(usersDir, {recursive: true});
        // Write to a temp file first so a crash mid-write can't corrupt the saved cards.
        const file = userFile(req), tmp = file + '.tmp';
        await writeFile(tmp, JSON.stringify(d, null, 2));
        await rename(tmp, file);
        res.json({ok: true, savedAt: new Date().toISOString()});
    } catch (e) {
        console.error('Failed to save cards:', e);
        res.status(500).json({error: 'Could not save cards'});
    }
});

app.listen(port, () => {
    console.log(`Flash cards listening on ${baseUrl}`);
});
