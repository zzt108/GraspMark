/** Finds the done box of a question file. The host and the page both use it. */

/** Marks the line of the done box. The view hides it. */
export const SEND_SIGN = '<!-- graspmark:send -->';

export interface DoneBox {
	ticked: boolean;
	/** The place of the letter between the brackets. */
	letter: number;
	/** Where the sign begins. */
	sign: number;
}

const TASK = /^ {0,3}[-*+] \[([ xX])\] /;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/s;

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
				found = { ticked: task[1] !== ' ', letter: from + task[0].length - 3, sign: from + sign };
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
