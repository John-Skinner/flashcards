export default function SignIn({message}) {
    return (
        <section className="panel">
            <strong>Sign in to see your decks</strong>
            <p className="hint">Each Google account gets its own set of decks.</p>
            <a className="btnlike primary" href="/auth/login">Sign in with Google</a>
            <div className="msg" role="status" aria-live="polite">{message}</div>
        </section>
    );
}
