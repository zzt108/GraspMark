/** Finds the done box of a question file. The host and the page both use it. */

/** Marks the line of the done box. The view hides it. */
export const SEND_SIGN = '<!-- graspmark:send -->';

export interface DoneBox {
	ticked: boolean;
	/** The place of the letter between the brackets. */
	letter: number;
	/** Where the sign begins. */
	sign: number;
	/** The bold texts for the empty and for the ticked box, each with its signs. Missing if the line has any other text. */
	labels?: { empty: Place; ticked: Place };
}

interface Place {
	from: number;
	to: number;
}

/** The beginning of a task, up to its text. The letter between the brackets is its group. */
export const TASK = /^ {0,3}[-*+] \[([ xX])\] /;
/** What stands between the box and the sign when it is two labels: `**first** / **second**`. */
const LABELS = /^( *)(\*\*(?!\s)[^*]+(?<!\s)\*\*) \/ (\*\*(?!\s)[^*]+(?<!\s)\*\*) *$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/s;

/** `from` is where the text begins in the document. */
function labelsIn(text: string, from: number): DoneBox['labels'] {
	const [, spaces, empty, ticked] = LABELS.exec(text) ?? [];
	if (spaces === undefined || !empty || !ticked) return undefined;
	const first = from + spaces.length;
	const second = first + empty.length + ' / '.length;
	return { empty: { from: first, to: first + empty.length }, ticked: { from: second, to: second + ticked.length } };
}

/**
 * The last task whose line holds the sign, outside of fenced code blocks. `text` has `\n` as line
 * ending. A fence that is not closed goes on to the end of the text.
 */
export function findDoneBox(text: string): DoneBox | undefined {
	if (!text.includes(SEND_SIGN)) return undefined;
	let found: DoneBox | undefined;
	let fence: string | undefined;
	let from = 0;
	for (const line of text.split('\n')) {
		const [, signs, rest] = FENCE.exec(line) ?? [];
		if (fence !== undefined) {
			if (signs?.startsWith(fence) && /^[ \t]*$/.test(rest!)) fence = undefined;
		} else if (signs && !(signs.startsWith('`') && rest!.includes('`'))) {
			fence = signs;
		} else {
			const task = TASK.exec(line);
			const sign = task ? line.indexOf(SEND_SIGN) : -1;
			if (task && sign >= 0) {
				const behindBox = task[0].length;
				found = { ticked: task[1] !== ' ', letter: from + behindBox - 3, sign: from + sign };
				const labels = labelsIn(line.slice(behindBox, sign), from + behindBox);
				if (labels) found.labels = labels;
			}
		}
		from += line.length + 1;
	}
	return found;
}

/** The text with the done box ticked; `undefined` when it has none. */
export function withDoneBoxTicked(text: string): string | undefined {
	const box = findDoneBox(text);
	if (!box || box.ticked) return box && text;
	return `${text.slice(0, box.letter)}x${text.slice(box.letter + 1)}`;
}

/** The text with the done box emptied; the same text when it has none. */
export function withDoneBoxEmptied(text: string): string {
	const box = findDoneBox(text);
	return box?.ticked ? `${text.slice(0, box.letter)} ${text.slice(box.letter + 1)}` : text;
}

/** Where the line of the done box begins and ends. */
function placeOfLine(text: string): [number, number] | undefined {
	const box = findDoneBox(text);
	if (!box) return undefined;
	const end = text.indexOf('\n', box.sign);
	return [text.lastIndexOf('\n', box.letter) + 1, end < 0 ? text.length : end];
}

export function doneBoxLine(text: string): string | undefined {
	const place = placeOfLine(text);
	return place && text.slice(...place);
}

/** The text without the line of the done box. */
export function withoutDoneBoxLine(text: string): string {
	const place = placeOfLine(text);
	if (!place) return text;
	// With its line end, or the one before it at the end of the text.
	return place[1] < text.length
		? text.slice(0, place[0]) + text.slice(place[1] + 1)
		: text.slice(0, Math.max(0, place[0] - 1));
}

/** The text with another line in the place of the done box; the same text when it has none. */
export function withDoneBoxLine(text: string, line: string): string {
	const place = placeOfLine(text);
	return place ? text.slice(0, place[0]) + line + text.slice(place[1]) : text;
}
