/** The language and the lines of a fenced code block, as Markdown means them. */

export const isClosed = (node) => node.getChildren('CodeMark').length > 1;

/** What stands behind the fence, up to the first space. */
export function languageOf(state, node) {
	const info = node.getChild('CodeInfo');
	return info ? state.sliceDoc(info.from, info.to).split(/\s/, 1)[0] : '';
}

/**
 * The lines of the code, each with its text and the place of its first letter in the document: without the fences,
 * the signs of a quote and the indent of a list. The parser reads a block to its end in one step, however long it is,
 * so none is missing.
 */
export function linesOf(state, node) {
	const { doc } = state;
	const lines = [];
	for (const part of node.getChildren('CodeText')) {
		let { from } = part;
		// A part holds the line ends too. What stands behind one can be in the next part, behind the sign of a quote.
		for (const [index, text] of state.sliceDoc(from, part.to).split('\n').entries()) {
			if (index > 0 || !lines.length) lines.push({ from, text });
			else if (text) lines[lines.length - 1] = { from, text };
			from += text.length + 1;
		}
	}
	// Without a closing fence, the last line end of the file is no part of the code.
	if (!isClosed(node) && lines.length > 1 && !lines.at(-1).text) lines.pop();
	const first = lines.find(({ text }) => /\S/.test(text));
	if (!first) return lines;
	// The fence can stand further to the right than the text around it. Each line loses as many spaces, as far as it
	// has them. Where the text around it begins is to be seen only in the lines of the code.
	const start = first.from - doc.lineAt(first.from).from;
	const extra = node.from - doc.lineAt(node.from).from - start;
	if (extra <= 0) return lines;
	return lines.map(({ from, text }) => {
		const spaces = Math.min(/^ */.exec(text)[0].length, extra);
		return { from: from + spaces, text: text.slice(spaces) };
	});
}

export const textOf = (state, node) =>
	linesOf(state, node)
		.map(({ text }) => text)
		.join('\n');
