import {useRef, useState} from 'react';
import {currentDeck, plural, uid} from '../lib/data.js';
import {exportCards, parseCards} from '../lib/importExport.js';

function CardForm({editing, questionRef, onSubmit, onCancel}) {
    const [q, setQ] = useState(editing?.q ?? '');
    const [a, setA] = useState(editing?.a ?? '');

    function submit() {
        if (onSubmit(q.trim(), a.trim()) && !editing) {
            setQ('');
            setA('');
        }
    }

    const onKeyDown = e => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            submit();
        }
    };

    return (
        <div className="panel">
            <strong>{editing ? 'Edit card' : 'Add a card'}</strong>
            <label htmlFor="fq">Question side</label>
            <textarea id="fq" ref={questionRef} placeholder="What goes on the front?"
                      value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKeyDown}/>
            <label htmlFor="fa">Answer side</label>
            <textarea id="fa" placeholder="What goes on the back?"
                      value={a} onChange={e => setA(e.target.value)} onKeyDown={onKeyDown}/>
            <div className="row gap-top">
                <button className="primary" onClick={submit}>{editing ? 'Save changes' : 'Add card'}</button>
                {editing && <button onClick={onCancel}>Cancel</button>}
                <span className="status">Ctrl+Enter also saves</span>
            </div>
        </div>
    );
}

function ImportExport({deck, onImport, setMsg}) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');

    function importFile(e) {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        f.text().then(
            t => onImport(t, n => n
                ? `Imported ${plural(n, 'card')} from ${f.name}.`
                : 'No cards found in that file. Each line needs a question and an answer.'),
            () => setMsg('Could not read that file.'),
        );
    }

    return (
        <details className="panel" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
            <summary>Import or export many cards</summary>
            <p className="hint">
                One card per line, with the question and answer separated by a tab, a | character, or a comma.
                Quote text that contains commas. You can also paste straight from a spreadsheet.
            </p>
            <label htmlFor="imp">Cards</label>
            <textarea id="imp" className="tall" placeholder={'Bonjour | Hello\nMerci | Thank you'}
                      value={text} onChange={e => setText(e.target.value)}/>
            <div className="row gap-top">
                <button className="primary" onClick={() => {
                    if (onImport(text, n => n
                        ? `Imported ${plural(n, 'card')}.`
                        : 'No cards found. Put a question and an answer on each line.')) setText('');
                }}>Import cards
                </button>
                <button onClick={() => {
                    setText(exportCards(deck.cards));
                    setOpen(true);
                    setMsg('Copy the text above to keep a backup or move cards to another deck.');
                }}>Show this deck as text
                </button>
                <label className="inline">
                    <input type="file" className="visually-hidden" accept=".csv,.tsv,.txt,text/plain,text/csv"
                           onChange={importFile}/>
                    <span className="btnlike">Load a file</span>
                </label>
            </div>
        </details>
    );
}

/* Add, edit, delete, import and export the cards in the current deck. */
export default function CardEditor({deck, updateAndRestart}) {
    const [editId, setEditId] = useState(null);
    const [msg, setMsg] = useState('');
    const questionRef = useRef(null);
    const cards = deck.cards;
    const editing = editId && cards.find(c => c.id === editId);

    const inDeck = d => currentDeck(d).cards;

    function saveCard(q, a) {
        if (!q || !a) {
            setMsg('Both sides need text.');
            return false;
        }
        if (editing) {
            updateAndRestart(d => Object.assign(inDeck(d).find(c => c.id === editing.id), {q, a}));
            setMsg('Card updated.');
            setEditId(null);
        } else {
            updateAndRestart(d => inDeck(d).push({id: uid(), q, a, known: false}));
            setMsg('Card added.');
        }
        requestAnimationFrame(() => questionRef.current?.focus());
        return true;
    }

    function deleteCard(id) {
        updateAndRestart(d => currentDeck(d).cards = inDeck(d).filter(c => c.id !== id));
        if (editId === id) setEditId(null);
        setMsg('Card deleted.');
    }

    // Returns true if any cards were imported.
    function importText(text, describe) {
        const found = parseCards(text);
        if (found.length) updateAndRestart(d => inDeck(d).push(...found.map(c => ({id: uid(), ...c, known: false}))));
        setMsg(describe(found.length));
        return found.length > 0;
    }

    return (
        <section>
            <CardForm key={editing ? editing.id : 'new'} editing={editing} questionRef={questionRef}
                      onSubmit={saveCard} onCancel={() => {
                setEditId(null);
                setMsg('');
            }}/>
            <ImportExport deck={deck} onImport={importText} setMsg={setMsg}/>
            <div className="msg" role="status" aria-live="polite">{msg}</div>
            <div className="panel list">
                <strong>{plural(cards.length, 'card')} in this deck</strong>
                {cards.length ? cards.map(c => (
                    <div className="item" key={c.id}>
                        <div className="s"><small>Question</small>{c.q}</div>
                        <div className="s">
                            <small>Answer</small>{c.a}
                            <span
                                className={'status' + (c.known ? ' k' : '')}>{c.known ? 'Learned' : 'Still learning'}</span>
                        </div>
                        <div className="row">
                            <button className="link" onClick={() => {
                                setEditId(c.id);
                                setMsg('');
                                window.scrollTo({top: 0, behavior: 'smooth'});
                            }}>Edit
                            </button>
                            <button className="link danger" onClick={() => deleteCard(c.id)}>Delete</button>
                        </div>
                    </div>
                )) : <div className="empty">No cards yet. Add one above.</div>}
            </div>
        </section>
    );
}
