/**
 * Where a link leads. The drawing puts the address and the hint on the element of the link, both in the text and in
 * the cells of tables, so that they are always the same and no code has to look for the link at a place.
 */
import { syntaxTree } from '@codemirror/language';
import { shownAddress } from '../shownAddress.ts';
import { isMac } from './platform.js';

const HINT = `${isMac ? 'Cmd' : 'Ctrl'}+click to open`;

/** What the element of a link carries: its address and the hint. Nothing if it leads nowhere. */
export const linkAttributes = (address) =>
	address ? { 'data-address': address, title: `${shownAddress(address)}\n${HINT}` } : {};

/** An address as Markdown means it: an escaped sign stands for itself, and `&amp;` for `&`. */
const meant = (text) =>
	text.replace(/\\([!-/:-@[-`{-~])|&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][\da-z]{1,31});/gi, (all, sign) => {
		if (sign) return sign;
		// The browser knows the names. The text of a `textarea` is never read as HTML elements.
		const reader = document.createElement('textarea');
		reader.innerHTML = all;
		return reader.value;
	});

/** The address that a `URL` node holds. */
export function addressIn(state, { from, to }) {
	const written = state.sliceDoc(from, to);
	return meant(written.startsWith('<') ? written.slice(1, -1) : written);
}

/** The `URL` node with the address of a link or an image. Its text or description can hold an address too. */
export function urlOf(node) {
	const close = node.getChildren('LinkMark')[1];
	return close && node.getChildren('URL').find((url) => url.from > close.from);
}

const labelOf = (text) => text.replace(/^\[|\]$/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

/** The address of each label that the document defines, by syntax tree: only a new tree can define others. */
const definitions = new WeakMap();
function definedLabels(state) {
	const tree = syntaxTree(state);
	let labels = definitions.get(tree);
	if (labels) return labels;
	labels = new Map();
	tree.iterate({
		enter: ({ name, node }) => {
			if (name === 'LinkReference') {
				const label = node.getChild('LinkLabel');
				const url = node.getChild('URL');
				const key = label && labelOf(state.sliceDoc(label.from, label.to));
				// If a label is defined twice, the first definition counts.
				if (label && !labels.has(key)) labels.set(key, url ? addressIn(state, url) : '');
			}
			// Definitions are blocks; no need to look into text.
			return !/^(Paragraph|ATXHeading|SetextHeading|FencedCode|CodeBlock|Table)/.test(name);
		},
	});
	definitions.set(tree, labels);
	return labels;
}

/** A footnote shows as source. */
export const isFootnote = (state, { from }) => state.sliceDoc(from, from + 2) === '[^';

/** Whether a `Link` node has its address behind it, and not only a label. */
export const hasOwnAddress = (node) => node.getChildren('LinkMark').length > 2;

/**
 * The address of a `Link` node; empty if it leads nowhere, as in `[a]()`. `undefined` if it is no link: without an
 * address and a definition it is plain text, such as `[!NOTE]` or `[[page]]`.
 */
export function linkAddress(state, node) {
	if (hasOwnAddress(node)) {
		const url = urlOf(node);
		return url ? addressIn(state, url) : '';
	}
	const label = node.getChild('LinkLabel');
	const [open, close] = node.getChildren('LinkMark');
	const wanted = label && label.to - label.from > 2 ? label : { from: open.to, to: close.from };
	return definedLabels(state).get(labelOf(state.sliceDoc(wanted.from, wanted.to)));
}

/** The address of a `URL` node that stands in the text or between `<` and `>`. */
export function bareAddress(state, node) {
	const address = addressIn(state, node);
	if (/^[a-z][-\w+.]*:/i.test(address)) return address;
	return /^www\./i.test(address) ? `http://${address}` : `mailto:${address}`;
}
