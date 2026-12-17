// Splits delimited text into rows of fields. Handles "quoted" fields with "" escapes.
function parseRows(text, delim) {
    const rows = [];
    let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (q) {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    f += '"';
                    i++;
                } else q = false;
            } else f += ch;
        } else if (ch === '"' && f === '') q = true;
        else if (ch === delim) {
            row.push(f);
            f = '';
        } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && text[i + 1] === '\n') i++;
            row.push(f);
            f = '';
            rows.push(row);
            row = [];
        } else f += ch;
    }
    if (f !== '' || row.length) {
        row.push(f);
        rows.push(row);
    }
    return rows;
}

// One card per line: question and answer separated by a tab, | or comma.
// Returns [{q, a}] for every line that has both sides.
export function parseCards(text) {
    const delim = text.includes('\t') ? '\t' : text.includes('|') ? '|' : ',';
    return parseRows(text, delim)
        .map(r => ({q: (r[0] || '').trim(), a: r.slice(1).join(delim).trim()}))
        .filter(c => c.q && c.a);
}

export const exportCards = cards =>
    cards.map(c => c.q.replace(/[\t\n]/g, ' ') + '\t' + c.a.replace(/[\t\n]/g, ' ')).join('\n');
