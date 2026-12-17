import {useState} from 'react';
import {currentDeck, uid} from '../lib/data.js';

/* Pick, create, rename and delete decks. */
export default function DeckBar({data, update, updateAndRestart}) {
    const [mode, setMode] = useState(null); // null | 'new' | 'rename'
    const [name, setName] = useState('');
    const [delArmed, setDelArmed] = useState(false);
    const deck = currentDeck(data);

    function openNameEditor(m) {
        setName(m === 'rename' ? deck.name : '');
        setMode(m);
    }

    function saveName() {
        const n = name.trim();
        if (!n) return;
        if (mode === 'new') {
            updateAndRestart(d => {
                const k = {id: uid(), name: n, cards: []};
                d.decks.push(k);
                d.cur = k.id;
            });
        } else {
            update(d => currentDeck(d).name = n);
        }
        setMode(null);
    }

    function deleteDeck() {
        if (!delArmed) return setDelArmed(true);
        updateAndRestart(d => {
            d.decks = d.decks.filter(k => k.id !== d.cur);
            if (!d.decks.length) d.decks.push({id: uid(), name: 'New deck', cards: []});
            d.cur = d.decks[0].id;
        });
        setDelArmed(false);
    }

    if (mode) {
        return (
            <div className="row">
                <input
                    type="text" aria-label="Deck name" placeholder="Deck name" maxLength={60} autoFocus
                    value={name}
                    onChange={e => setName(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter') saveName();
                        if (e.key === 'Escape') setMode(null);
                    }}
                />
                <button className="primary" onClick={saveName}>{mode === 'new' ? 'Create deck' : 'Save name'}</button>
                <button onClick={() => setMode(null)}>Cancel</button>
            </div>
        );
    }

    return (
        <div className="row">
            <select
                aria-label="Deck"
                value={deck.id}
                onChange={e => {
                    const id = e.target.value;
                    setDelArmed(false);
                    updateAndRestart(d => d.cur = id);
                }}
            >
                {data.decks.map(d => <option key={d.id} value={d.id}>{d.name} ({d.cards.length})</option>)}
            </select>
            <button onClick={() => openNameEditor('new')}>New deck</button>
            <button onClick={() => openNameEditor('rename')}>Rename</button>
            <button className="danger" onClick={deleteDeck}>{delArmed ? 'Click again to delete' : 'Delete'}</button>
        </div>
    );
}
