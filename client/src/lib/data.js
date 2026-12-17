export const uid = () => Math.random().toString(36).slice(2, 9);

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// The deck currently selected in the saved data.
export const currentDeck = data => data.decks.find(d => d.id === data.cur) || data.decks[0];

export function defaultData() {
    return {
        cur: 'd1', decks: [{
            id: 'd1', name: 'My first deck', cards: [
                {id: uid(), q: 'Capital of Australia?', a: 'Canberra', known: false},
                {id: uid(), q: 'What does HTTP stand for?', a: 'HyperText Transfer Protocol', known: false},
                {
                    id: uid(),
                    q: 'Tap this card to flip it. Then add your own cards in Edit cards.',
                    a: 'Your answer side shows here.',
                    known: false,
                }],
        }],
    };
}

/* A study round: the cards to go through, in order, and how far along we are. */
export function newRound(cards, {shuffle, onlyLearning}) {
    const order = cards.filter(c => !onlyLearning || !c.known).map(c => c.id);
    if (shuffle) for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }
    return {order, i: 0, flipped: false, got: 0, again: 0, done: false};
}
