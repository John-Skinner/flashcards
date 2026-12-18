import {useEffect, useRef} from 'react';
import FlashCard from './FlashCard.jsx';

function Options({opts, onChange}) {
    const box = (key, label, rebuild) => (
        <label>
            <input type="checkbox" checked={opts[key]}
                   onChange={e => onChange({...opts, [key]: e.target.checked}, rebuild)}/>
            {' '}{label}
        </label>
    );
    return (
        <div className="opts">
            {box('shuffle', 'Shuffle', true)}
            {box('reverse', 'Show answer first', false)}
            {box('onlyLearning', 'Only cards I’m still learning', true)}
        </div>
    );
}

export default function Study({deck, opts, onOptsChange, round, setRound, update, onResetKnown, onAddCards}) {
    const all = deck.cards;
    const known = all.filter(c => c.known).length;
    const card = !round.done && all.find(c => c.id === round.order[round.i]);

    const flip = () => setRound(r => ({...r, flipped: !r.flipped}));
    const move = d => setRound(r => (!r.order.length || r.done) ? r
        : {...r, i: (r.i + d + r.order.length) % r.order.length, flipped: false});

    function mark(isKnown) {
        if (!card) return;
        update(dt => dt.decks.find(k => k.id === deck.id).cards.find(c => c.id === card.id).known = isKnown);
        setRound(r => ({
            ...r,
            got: r.got + (isKnown ? 1 : 0),
            again: r.again + (isKnown ? 0 : 1),
            ...(r.i >= r.order.length - 1 ? {done: true} : {i: r.i + 1, flipped: false}),
        }));
    }

    // Space or Enter flips, arrow keys move.
    const keys = useRef(null);
    keys.current = {flip: card ? flip : null, move};
    useEffect(() => {
        const onKey = e => {
            const tag = document.activeElement.tagName;
            if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
            if (e.key === ' ' || e.key === 'Enter') {
                if (tag === 'BUTTON' || !keys.current.flip) return;
                e.preventDefault();
                keys.current.flip();
            } else if (e.key === 'ArrowRight') keys.current.move(1);
            else if (e.key === 'ArrowLeft') keys.current.move(-1);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    let body;
    if (!all.length) {
        body = (
            <div className="empty">
                This deck has no cards yet.<br/>
                <button className="primary gap-top" onClick={onAddCards}>Add your first card</button>
            </div>
        );
    } else if (!round.order.length) {
        body = (
            <div className="empty">
                Nothing to study with these settings. You’ve marked every card as learned.<br/>
                <button className="gap-top" onClick={onResetKnown}>Reset learned marks</button>
            </div>
        );
    } else if (round.done) {
        body = (
            <div className="panel empty">
                <strong>Round complete</strong>
                <p>{round.got} learned, {round.again} still learning.</p>
                <div className="row center">
                    <button className="primary" onClick={() => onOptsChange(opts, true)}>Study again</button>
                    {round.again > 0 && (
                        <button onClick={() => onOptsChange({...opts, onlyLearning: true}, true)}>
                            Review the ones I’m still learning
                        </button>
                    )}
                </div>
            </div>
        );
    } else if (card) {
        body = (
            <>
                <FlashCard card={card} reverse={opts.reverse} flipped={round.flipped} onFlip={flip}/>
                <div className="nav">
                    <button aria-label="Previous card" onClick={() => move(-1)}>Back</button>
                    <div className="mid">
                        <button className="warn" onClick={() => mark(false)}>Still learning</button>
                        <button className="good" onClick={() => mark(true)}>Got it</button>
                    </div>
                    <button aria-label="Next card" onClick={() => move(1)}>Skip</button>
                </div>
                <div className="prog">Card {round.i + 1} of {round.order.length}. Space flips, arrow keys move.</div>
            </>
        );
    }

    return (
        <section>
            <Options opts={opts} onChange={onOptsChange}/>
            {body}
            <div className="prog">
                {known} of {all.length} cards marked learned
                <div className="bar"><i style={{width: `${all.length ? known / all.length * 100 : 0}%`}}/></div>
            </div>
        </section>
    );
}
