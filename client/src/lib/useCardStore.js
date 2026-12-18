import {useEffect, useMemo, useRef, useState} from 'react';
import {defaultData} from './data.js';

/* ---------- saving ----------
   Each signed-in user has their own decks on the server, plus a copy in this browser.
   Every change is saved to this browser right away and to the server shortly after.
   saveNow() saves to the server immediately. */

const storeKey = user => 'flashcards-v1:' + user.id;
// Set while this browser has changes the server hasn't accepted yet.
const unsyncedKey = user => 'flashcards-unsynced:' + user.id;
const OFFLINE = 'Couldn’t reach the server. Your cards are only saved in this browser.';

function withValidCur(d) {
    return d.decks.some(k => k.id === d.cur) ? d : {...d, cur: d.decks[0].id};
}

function loadLocal(user) {
    try {
        let r = localStorage.getItem(storeKey(user));
        // Cards saved by this browser before sign-in existed go to
        // the first user who signs in here.
        const legacy = !r && localStorage.getItem('flashcards-v1');
        if (legacy) r = legacy;
        if (r) {
            const d = JSON.parse(r);
            if (d && d.decks && d.decks.length) {
                if (legacy) {
                    localStorage.setItem(storeKey(user), legacy);
                    localStorage.setItem(unsyncedKey(user), '1');
                    localStorage.removeItem('flashcards-v1');
                }
                return withValidCur(d);
            }
        }
    } catch {
        // Unreadable local copy: start fresh.
    }
    return defaultData();
}

/**
 * Holds the signed-in user's decks and keeps them saved.
 *  - onSessionEnded(): the server says we're no longer signed in.
 *  - onRemoteLoad(data): the server copy replaced what was loaded from this browser.
 */
export function useCardStore(user, {onSessionEnded, onRemoteLoad}) {
    const [data, setData] = useState(null);
    const [saveState, setSaveState] = useState({text: '', cls: ''});

    const callbacks = useRef(null);
    callbacks.current = {onSessionEnded, onRemoteLoad};

    // Mutable sync state shared by the functions below; none of it affects rendering.
    const s = useRef({user: null, data: null, dirty: false, timer: null, inflight: null}).current;

    const api = useMemo(() => {
        const status = (text, cls = '') => setSaveState({text, cls});

        function sessionEnded() {
            // Changes stay in this browser and are uploaded after signing in again.
            s.dirty = true;
            callbacks.current.onSessionEnded();
        }

        async function putCards() {
            const who = s.user;
            if (!who) return;
            const body = JSON.stringify(s.data);
            s.dirty = false;
            status('Saving…');
            try {
                const r = await fetch('/api/cards', {
                    method: 'PUT',
                    headers: {'Content-Type': 'application/json'},
                    body
                });
                if (r.status === 401) return sessionEnded();
                if (!r.ok) throw new Error(r.status);
                if (who !== s.user) return;
                if (!s.dirty) {
                    localStorage.removeItem(unsyncedKey(who));
                    const t = new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
                    status('Saved at ' + t, 'ok');
                }
            } catch {
                s.dirty = true;
                status(OFFLINE, 'err');
            }
        }

        // Saves run one at a time, in order. Returns a promise that settles when this save is done.
        function saveNow() {
            clearTimeout(s.timer);
            const p = (s.inflight || Promise.resolve()).then(putCards);
            s.inflight = p;
            p.finally(() => {
                if (s.inflight === p) s.inflight = null;
            });
            return p;
        }

        function replace(d) {
            s.data = d;
            setData(d);
        }

        /** Applies fn to a copy of the data, saves it, and returns the new data. */
        function update(fn) {
            const next = structuredClone(s.data);
            fn(next);
            replace(next);
            try {
                localStorage.setItem(storeKey(s.user), JSON.stringify(next));
                localStorage.setItem(unsyncedKey(s.user), '1');
            } catch {
                // Browser storage full or blocked; the server save below still runs.
            }
            s.dirty = true;
            status('Unsaved changes');
            clearTimeout(s.timer);
            s.timer = setTimeout(saveNow, 800);
            return next;
        }

        async function loadFromServer(isCancelled) {
            const who = s.user;
            // Changes this browser couldn't upload last time win over the server copy.
            if (localStorage.getItem(unsyncedKey(who))) return saveNow();
            try {
                const r = await fetch('/api/cards');
                if (isCancelled()) return;
                if (r.status === 401) return sessionEnded();
                // Nothing on the server for this user yet: upload what this browser has.
                if (r.status === 204) return saveNow();
                if (!r.ok) throw new Error(r.status);
                const d = await r.json();
                if (isCancelled() || s.dirty) return; // edited while loading; keep the edits
                if (d && d.decks && d.decks.length) {
                    const fixed = withValidCur(d);
                    replace(fixed);
                    localStorage.setItem(storeKey(who), JSON.stringify(fixed));
                    callbacks.current.onRemoteLoad(fixed);
                }
                status('All changes saved', 'ok');
            } catch {
                if (!isCancelled()) status(OFFLINE, 'err');
            }
        }

        function start(u) {
            s.user = u;
            s.dirty = false;
            replace(loadLocal(u));
            status('Loading…');
        }

        /** Pushes pending changes to the server and forgets this browser's copy once it's safe. */
        async function finish() {
            if (s.dirty) await saveNow();
            else if (s.inflight) await s.inflight;
            // Don't leave this user's cards behind in the browser once the server has them.
            if (!localStorage.getItem(unsyncedKey(s.user))) localStorage.removeItem(storeKey(s.user));
        }

        // Flush a pending save if the page is closed before the timer fires.
        function flushOnPageHide() {
            if (!s.dirty || !s.user) return;
            fetch('/api/cards', {
                method: 'PUT',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(s.data),
                keepalive: true,
            }).catch(() => {
            });
        }

        return {start, loadFromServer, update, saveNow, finish, flushOnPageHide};
    }, [s]);

    useEffect(() => {
        if (!user) return;
        let cancelled = false;
        api.start(user);
        api.loadFromServer(() => cancelled);
        return () => {
            cancelled = true;
        };
    }, [user, api]);

    useEffect(() => {
        window.addEventListener('pagehide', api.flushOnPageHide);
        return () => window.removeEventListener('pagehide', api.flushOnPageHide);
    }, [api]);

    return {data, saveState, update: api.update, saveNow: api.saveNow, finish: api.finish};
}
