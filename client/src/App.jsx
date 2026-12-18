import {useCallback, useEffect, useState} from 'react';
import {useCardStore} from './lib/useCardStore.js';
import {currentDeck, newRound} from './lib/data.js';
import SignIn from './components/SignIn.jsx';
import SaveBox from './components/SaveBox.jsx';
import DeckBar from './components/DeckBar.jsx';
import Study from './components/Study.jsx';
import CardEditor from './components/CardEditor.jsx';

export default function App() {
    // Sign-in is handled by the server (Keycloak with Google).
    const [user, setUser] = useState(null);         // {id, name, email} from /api/me
    const [signinMsg, setSigninMsg] = useState(null); // null: sign-in panel hidden
    const [tab, setTab] = useState('study');
    const [opts, setOpts] = useState({shuffle: false, reverse: false, onlyLearning: false});
    const [round, setRound] = useState(null);

    const restartWith = useCallback((data, o) => setRound(newRound(currentDeck(data).cards, o)), []);

    const store = useCardStore(user, {
        onSessionEnded: () => setSigninMsg('You’ve been signed out. Sign in again to save your changes. They’re kept in this browser until then.'),
        onRemoteLoad: data => restartWith(data, opts),
    });
    const {data, update, saveNow} = store;

    /** Starts a new study round, e.g. after the cards or the study options changed. */
    const restart = (d = data, o = opts) => restartWith(d, o);
    // Changes that alter which cards are in the deck also start a new round.
    const updateAndRestart = fn => restart(update(fn));

    useEffect(() => {
        fetch('/api/me')
            .then(r => {
                if (r.status === 401) return setSigninMsg('');
                if (!r.ok) throw new Error(r.status);
                return r.json().then(setUser);
            })
            .catch(() => setSigninMsg('Couldn’t reach the server. Check your connection and reload.'));
    }, []);

    // The first round starts once the cards are loaded.
    useEffect(() => {
        if (data && !round) restartWith(data, opts);
    }, [data, round, opts, restartWith]);

    useEffect(() => {
        if (!user) return;
        const onKey = e => {
            if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                saveNow();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [user, saveNow]);

    async function signOut() {
        await store.finish();
        location.href = '/auth/logout';
    }

    const signedIn = signinMsg === null && user && data && round;
    const deck = data && currentDeck(data);

    return (
        <main>
            <div className="head">
                <h1>Flash cards</h1>
                {signedIn && <SaveBox state={store.saveState} onSave={saveNow}/>}
            </div>
            {signinMsg !== null && <SignIn message={signinMsg}/>}
            {signedIn && (
                <div>
                    <div className="userbar">
                        Signed in as <strong>{user.email ? `${user.name} (${user.email})` : user.name}</strong>
                        <button className="link" onClick={signOut}>Sign out</button>
                    </div>
                    <DeckBar data={data} update={update} updateAndRestart={updateAndRestart}/>
                    <div className="tabs" role="tablist">
                        <button role="tab" aria-selected={tab === 'study'} onClick={() => setTab('study')}>Study
                        </button>
                        <button role="tab" aria-selected={tab === 'cards'} onClick={() => setTab('cards')}>Edit cards
                        </button>
                    </div>
                    {tab === 'study' ? (
                        <Study
                            deck={deck}
                            opts={opts}
                            onOptsChange={(o, rebuild) => {
                                setOpts(o);
                                if (rebuild) restart(data, o);
                                else setRound(r => ({...r, flipped: false}));
                            }}
                            round={round}
                            setRound={setRound}
                            update={update}
                            onResetKnown={() => {
                                const o = {...opts, onlyLearning: false};
                                setOpts(o);
                                restart(update(d => currentDeck(d).cards.forEach(c => c.known = false)), o);
                            }}
                            onAddCards={() => setTab('cards')}
                        />
                    ) : (
                        <CardEditor key={deck.id} deck={deck} updateAndRestart={updateAndRestart}/>
                    )}
                </div>
            )}
        </main>
    );
}
