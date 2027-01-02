/**
 * The line that the fragment of a link names, the part behind its `#`. The host and the page both use it, so it
 * knows neither the editor nor a DOM. It parses the whole text itself: the host has no editor, and the tree of the
 * editor can be incomplete in a long document. That takes a moment, so call it at a click and not while drawing.
 */
import { GFM, parser } from '@lezer/markdown';
import { resolvedOnce } from './shownAddress';

export type Place =
	| { kind: 'start' }
	/** Counted from 1. */
	| { kind: 'line'; line: number }
	| { kind: 'notFound' };

/** Parses Markdown as the formatted view does. */
export const markdown = parser.configure([GFM]);
type SyntaxNode = ReturnType<typeof markdown.parse>['topNode'];

/** The text whose nodes are read, and the labels that it defines. */
interface Source {
	text: string;
	labels: Set<string>;
}

const HEADING = /^(ATX|Setext)Heading/;
const CODE = /^(FencedCode|CodeBlock)$/;
/** Blocks that hold neither a heading nor the definition of a label. */
const LEAF = /^(Paragraph|FencedCode|CodeBlock|HTMLBlock|CommentBlock|ProcessingInstructionBlock|Table)$/;

/** The text with `\n` as its only line end. */
export const withPlainLineEnds = (text: string) => text.replace(/\r\n?/g, '\n');

/** The content of a file, without its byte order mark and with `\n` as its only line end. */
export const plainText = (text: string) => withPlainLineEnds(text.replace(/^\uFEFF/, ''));

/** Where the text behind the front matter begins, or 0. The same lines count as front matter as in the view. */
function behindFrontMatter(text: string): number {
	return /^---\n(?:.*\n)*?(?:---|\.\.\.)[^\S\n]*(?:\n|$)/.exec(text)?.[0].length ?? 0;
}

const ACCENTS: Record<string, string> = {
	grave: '\u0300',
	acute: '\u0301',
	circ: '\u0302',
	tilde: '\u0303',
	uml: '\u0308',
	ring: '\u030A',
	dblac: '\u030B',
	caron: '\u030C',
	cedil: '\u0327',
};
const LETTER_WITH_ACCENT = new RegExp(`^([a-z])(${Object.keys(ACCENTS).join('|')})$`, 'i');

/** Names of signs. They leave the name of a heading anyway, so it matters only that their letters do not stay. */
const SIGNS =
	/^(amp|lt|gt|quot|apos|nbsp|ensp|emsp|thinsp|shy|copy|reg|trade|hellip|ndash|mdash|[lrsb]squo|[lrb]dquo|[lr]aquo|bull|middot|times|divide|plusmn|minus|deg|sect|para|euro|pound|yen|cent|[lrud]arr|harr|check|star)$/i;

/**
 * What `&amp;` and the like stand for. Left out are the rarer of the 2000 names of HTML, also letters such as
 * `&szlig;` and `&alpha;`: they stay as they are written, so such a heading is found only by that name.
 */
function entity(written: string): string {
	const name = written.slice(1, -1);
	if (name.startsWith('#')) {
		const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
		return code <= 0x10ffff ? String.fromCodePoint(code) : '';
	}
	const [, letter, accent] = LETTER_WITH_ACCENT.exec(name) ?? [];
	if (letter) return letter + ACCENTS[accent.toLowerCase()];
	return SIGNS.test(name) ? '' : written;
}

const labelOf = (written: string) => written.replace(/^\[|\]$/g, '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Where the text of a link or an image ends, if it is one: `[a][x]` without a definition of `x` is only text. */
function endOfLinkText({ text, labels }: Source, node: SyntaxNode): number | undefined {
	const [, close, ...ofAddress] = node.getChildren('LinkMark');
	if (ofAddress.length > 0) return close.from;
	const label = node.getChild('LinkLabel');
	const written = label ? text.slice(label.from, label.to) : '[]';
	// `[a]` and `[a][]` are their own label.
	const own = text.slice(node.from, close.to).replace(/^!/, '');
	return labels.has(labelOf(written === '[]' ? own : written)) ? close.from : undefined;
}

/** What a reader sees of a node. */
function seen(source: Source, node: SyntaxNode): string {
	const { text } = source;
	const { name, from, to } = node;
	if (/Mark$/.test(name) || ['HTMLTag', 'Comment', 'ProcessingInstruction'].includes(name)) return '';
	if (name === 'Escape') return text.slice(from + 1, to);
	if (name === 'Entity') return entity(text.slice(from, to));
	if (name === 'Link') return seenBetween(source, node, from, endOfLinkText(source, node) ?? to);
	if (name === 'Image' && endOfLinkText(source, node) !== undefined) return '';
	const inside = seenBetween(source, node, from, to);
	// In `` `` a`b `` `` the spaces only keep the signs apart.
	const apart = name === 'InlineCode' && /^\s/.test(inside) && /\s$/.test(inside) && inside.trim() !== '';
	return apart ? inside.slice(1, -1) : inside;
}

/** What a reader sees of a part of a node: the text between its children, and what is seen of them. */
function seenBetween(source: Source, node: SyntaxNode, from: number, to: number): string {
	let result = '';
	let place = from;
	for (let child = node.firstChild; child; child = child.nextSibling) {
		if (child.from < from || child.to > to) continue;
		result += source.text.slice(place, child.from) + seen(source, child);
		place = child.to;
	}
	return result + source.text.slice(place, to);
}

function textOfHeading(source: Source, heading: SyntaxNode): string {
	const marks = heading.getChildren('HeaderMark');
	const above = heading.name.startsWith('Setext');
	const start = above ? heading.from : marks[0].to;
	const end = (above ? marks[0] : marks[1])?.from ?? heading.to;
	// The spaces at both ends are no part of the heading, but the one behind an emoji is.
	const written = source.text.slice(start, end);
	const from = start + written.length - written.trimStart().length;
	const to = from + written.trim().length;
	const [first, ...more] = seenBetween(source, heading, from, to).split('\n');
	if (more.length === 0) return first;
	// Several lines are read as one. In a quote, the last one holds only the sign of the quote.
	return [first.trimEnd(), ...more.map((line) => line.trim())].filter((line) => line !== '').join(' ');
}

/** The same for both Unicode forms of an accent, for large and small letters, and without the joints of emoji. */
const comparable = (name: string) => name.replace(/[\uFE0F\u200D]/g, '').toLowerCase().normalize('NFC');

/** As GitHub does it: letters, their marks, digits, `_` and `-` stay, and each space becomes a `-`. */
const nameOf = (heading: string) => comparable(heading.replace(/[^\p{L}\p{M}\p{Nd}_ -]/gu, '').replace(/ /g, '-'));

/** The headings and the code blocks of a text, as nodes. Their places are counted from `start`. */
function readBlocks(text: string) {
	const start = behindFrontMatter(text);
	const source: Source = { text: text.slice(start), labels: new Set() };
	const headings: SyntaxNode[] = [];
	const code: SyntaxNode[] = [];
	markdown.parse(source.text).iterate({
		enter: ({ name, node }) => {
			if (HEADING.test(name)) headings.push(node);
			if (CODE.test(name)) code.push(node);
			const label = name === 'LinkReference' && node.getChild('LinkLabel');
			if (label) source.labels.add(labelOf(source.text.slice(label.from, label.to)));
			return !HEADING.test(name) && !LEAF.test(name);
		},
	});
	return { start, source, headings, code };
}

/** Where the headings and the code blocks of a text are. */
export interface Outline {
	/** `text` is what a reader sees of the heading. */
	headings: { from: number; text: string }[];
	code: { from: number; to: number }[];
}

/** `text` has `\n` as line ending. */
export function outlineOf(text: string): Outline {
	const { start, source, headings, code } = readBlocks(text);
	return {
		headings: headings.map((heading) => ({ from: start + heading.from, text: textOfHeading(source, heading) })),
		code: code.map(({ from, to }) => ({ from: start + from, to: start + to })),
	};
}

/** Where the heading with this name begins. `text` has `\n` as line ending. */
function findHeading(text: string, wanted: string): number | undefined {
	const { start, source, headings } = readBlocks(text);
	/** How often each name came already, without the numbers that were added. */
	const times = new Map<string, number>();
	for (const heading of headings) {
		const name = nameOf(textOfHeading(source, heading));
		const before = times.get(name) ?? 0;
		times.set(name, before + 1);
		if ((before === 0 ? name : `${name}-${before}`) === wanted) return start + heading.from;
	}
	return undefined;
}

const lineCount = (text: string) => text.split('\n').length;

/**
 * The line of `L20`, `L20-L30` or `L20C5`, counted from 1, or nothing for any other fragment. A line behind the end
 * means the last one. This is all that counts in a file that is not Markdown; `placeOf` is for Markdown.
 */
export function countedLine(text: string, fragment: string): number | undefined {
	const [, number] = /^L(\d+)(?:C\d+)?(?:-L\d+(?:C\d+)?)?$/i.exec(resolvedOnce(fragment)) ?? [];
	if (number === undefined) return undefined;
	return Math.min(Math.max(Number(number), 1), lineCount(withPlainLineEnds(text)));
}

/**
 * The place in a Markdown text that a fragment names, without its `#` and as it is written in the address: the codes
 * such as `%C3%A1` are resolved here. An empty fragment means the start. A heading named `L20` wins over line 20.
 */
export function placeOf(text: string, fragment: string): Place {
	if (fragment === '') return { kind: 'start' };
	const plain = withPlainLineEnds(text);
	const heading = findHeading(plain, comparable(resolvedOnce(fragment)));
	const line = heading === undefined ? countedLine(plain, fragment) : lineCount(plain.slice(0, heading));
	return line === undefined ? { kind: 'notFound' } : { kind: 'line', line };
}
