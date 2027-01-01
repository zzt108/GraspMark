/**
 * The first line of a question file, which says whose turn it is, and what becomes of it when the user pauses after
 * "Send". The bridge, the host and the page use it.
 */
import { withDoneBoxEmptied } from './doneBox';
import type { TextChange } from './textChange';

/** `⏳`: the file waits for the user. `✅`: the answers were read, or the work is finished. */
export type StateSign = '⏳' | '✅';

const STATE_LINE = /^> [⏳✅]/;

/**
 * Whether the text has neither a line break nor another control sign. The last two are line breaks for JavaScript, so a
 * search for the first line would end there.
 */
export const isOneLine = (text: string) => !/[\p{Cc}\u2028\u2029]/u.test(text);

/** The state line; nothing when one of the texts has a line break, because the line would end there. */
export function stateLine(sign: StateSign, bold: string, text = ''): string | undefined {
	if (!isOneLine(bold + text)) return undefined;
	return `> ${sign} **${bold}**${text && ` ${text}`}`;
}

/** The byte order mark, the first line, its line end, and the rest. */
function firstLineOf(text: string) {
	const [whole, mark, line, end] = /^(\uFEFF?)([^\r\n]*)(\r\n|\r|\n|)/.exec(text)!;
	return { mark: mark!, line: line!, end: end!, rest: text.slice(whole.length) };
}

/** The first line, if it is a state line and not the heading or another quote. */
export function stateLineOf(text: string): string | undefined {
	const { line } = firstLineOf(text);
	return STATE_LINE.test(line) ? line : undefined;
}

export const hasStateLine = (text: string) => stateLineOf(text) !== undefined;

/** The text with this state line in the place of its old one, or in front. Every other byte stays. */
export function withStateLine(text: string, state: string): string {
	const { mark, line, end, rest } = firstLineOf(text);
	if (STATE_LINE.test(line)) return mark + state + end + rest;
	const newEnd = end || '\n';
	// Without an empty line, a quote below would become a part of the state line.
	return mark + state + newEnd + (line.trim() === '' ? '' : newEnd) + line + end + rest;
}

export const WAITING_FOR_YOU = stateLine('⏳', 'WAITING FOR YOU.', 'Press Send when you have finished.')!;
/** The user changes something after sending, so Claude waits. */
export const PAUSED = stateLine('⏳', 'PAUSED.', 'Press Send again when you have finished.')!;

/** The state line if it says that Claude has the answers or has finished. Its text can be any. */
export function lineOfClaude(text: string): string | undefined {
	const line = stateLineOf(text);
	return line?.startsWith('> ✅') ? line : undefined;
}

/** Puts a line in the place of another one, also when the user has typed something in front of it. */
function replacing(text: string, line: string, insert: string): TextChange | undefined {
	const from = text.indexOf(line);
	const isFirst = from >= 0 && !text.slice(0, from).trimStart().includes('\n');
	return isFirst ? { from, to: from + line.length, insert } : undefined;
}

/** The letters that the user has added to the line, so that they can stay behind the new one. */
export function typedInto(line: string, now: string): string {
	let found = 0;
	let typed = '';
	for (const letter of now) {
		if (line.startsWith(letter, found)) found += letter.length;
		else typed += letter;
	}
	return found === line.length ? typed : '';
}

/** What a pause changes in the state line. `known` is the line as Claude wrote it last. */
export function pausing(text: string, known?: string): TextChange | undefined {
	const line = lineOfClaude(text) ?? known;
	if (line === undefined) return undefined;
	return replacing(text, line, PAUSED + (known === undefined ? '' : typedInto(known, line)));
}

/** What the end of a pause changes. Without the line from before it says what a file says that Claude has not read. */
export const resuming = (text: string, before = WAITING_FOR_YOU) => replacing(text, PAUSED, before);

export const withChange = (text: string, change: TextChange | undefined) =>
	change ? text.slice(0, change.from) + change.insert + text.slice(change.to) : text;

/** Whether this is the text that was sent, apart from what a pause changes. */
export function isSentText(text: string, sent: string): boolean {
	const withoutTick = withDoneBoxEmptied(text);
	return (
		withoutTick === withDoneBoxEmptied(sent) ||
		(hasStateLine(sent) && withoutTick === withDoneBoxEmptied(withStateLine(sent, PAUSED)))
	);
}
