function sizeFor(text) {
    const n = text.length;
    return n < 40 ? 28 : n < 120 ? 22 : n < 260 ? 18 : 15;
}

function Face({className = 'face', tag, text}) {
    return (
        <div className={className}>
            <div className="tag">{tag}</div>
            <div className="txt" style={{fontSize: sizeFor(text)}}>{text}</div>
        </div>
    );
}

/* A ruled index card that flips over when pressed. */
export default function FlashCard({card, reverse, flipped, onFlip}) {
    const [front, back] = reverse ? [card.a, card.q] : [card.q, card.a];
    return (
        <div className="stage">
            <button className={'card' + (flipped ? ' flipped' : '')} aria-label="Flash card. Press to flip."
                    onClick={onFlip}>
                <Face tag={reverse ? 'Answer' : 'Question'} text={front}/>
                <Face className="face back" tag={reverse ? 'Question' : 'Answer'} text={back}/>
            </button>
        </div>
    );
}
