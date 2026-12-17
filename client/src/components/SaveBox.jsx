export default function SaveBox({state, onSave}) {
    return (
        <div className="savebox">
            <span className={'savestate' + (state.cls ? ' ' + state.cls : '')} role="status" aria-live="polite">
                {state.text}
            </span>
            <button className="primary" title="Save your cards (Ctrl+S)" onClick={() => onSave()}>Save</button>
        </div>
    );
}
