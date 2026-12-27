/** The smallest change between two texts. Used by the host and by the page; knows neither editor. */

export interface TextChange {
	/** The range of the old text that is replaced, in code units. */
	from: number;
	to: number;
	insert: string;
}

/** Whether a range that starts or ends here would cut a CRLF or a character of two code units. */
function cutsCharacter(text: string, at: number): boolean {
	const before = text.charCodeAt(at - 1);
	const after = text.charCodeAt(at);
	const crlf = before === 0x0d && after === 0x0a;
	const surrogatePair = before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff;
	return crlf || surrogatePair;
}

/** `undefined` for equal texts. */
export function smallestChange(before: string, after: string): TextChange | undefined {
	if (before === after) return undefined;
	const shorter = Math.min(before.length, after.length);

	let start = 0;
	while (start < shorter && before[start] === after[start]) start++;
	while (start > 0 && (cutsCharacter(before, start) || cutsCharacter(after, start))) start--;

	let end = 0;
	while (end < shorter - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
	while (end > 0 && (cutsCharacter(before, before.length - end) || cutsCharacter(after, after.length - end))) end--;

	return { from: start, to: before.length - end, insert: after.slice(start, after.length - end) };
}

/** Above this many differing lines the comparison costs too much, and the texts count as one change. */
const MAX_DIFFERENT_LINES = 2000;

/** A run of lines of the old text and the run of the new text that takes its place. */
export interface Run {
	before: number;
	removed: number;
	after: number;
	added: number;
}

/** For texts that differ too much to be compared: one run from the first to the last difference. */
export function betweenEqualEnds(before: string[], after: string[], isSame = (a: string, b: string) => a === b): Run {
	const shorter = Math.min(before.length, after.length);
	let start = 0;
	while (start < shorter && isSame(before[start]!, after[start]!)) start++;
	let end = 0;
	while (end < shorter - start && isSame(before[before.length - 1 - end]!, after[after.length - 1 - end]!)) end++;
	return { before: start, removed: before.length - start - end, after: start, added: after.length - start - end };
}

/** The runs of differing lines (Myers), or `undefined` for more than `MAX_DIFFERENT_LINES` of them. */
export function differingRuns(before: string[], after: string[]): Run[] | undefined {
	const max = Math.min(before.length + after.length, MAX_DIFFERENT_LINES);
	const offset = max + 1;
	// For each diagonal, the furthest line of the old text that is reached.
	const reached = new Int32Array(2 * max + 3);
	const rounds: Int32Array[] = [];
	for (let d = 0; d <= max; d++) {
		rounds.push(reached.slice(offset - d, offset + d + 1));
		for (let k = -d; k <= d; k += 2) {
			const down = k === -d || (k !== d && reached[offset + k - 1]! < reached[offset + k + 1]!);
			let x = down ? reached[offset + k + 1]! : reached[offset + k - 1]! + 1;
			while (x < before.length && x - k < after.length && before[x] === after[x - k]) x++;
			reached[offset + k] = x;
			if (x >= before.length && x - k >= after.length) return walkBack(rounds, before.length, after.length);
		}
	}
	return undefined;
}

function walkBack(rounds: Int32Array[], x: number, y: number): Run[] {
	const runs: Run[] = [];
	for (let d = rounds.length - 1; d > 0; d--) {
		// What the round before had reached: the diagonals -d to d.
		const at = (k: number) => rounds[d]![k + d]!;
		const k = x - y;
		const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
		const previousX = at(down ? k + 1 : k - 1);
		const previousY = previousX - (down ? k + 1 : k - 1);
		const startX = down ? previousX : previousX + 1;
		const startY = startX - k;
		const next = runs[runs.length - 1];
		if (next && next.before === startX && next.after === startY) {
			next.before = previousX;
			next.after = previousY;
			next.removed += down ? 0 : 1;
			next.added += down ? 1 : 0;
		} else {
			runs.push({ before: previousX, removed: down ? 0 : 1, after: previousY, added: down ? 1 : 0 });
		}
		x = previousX;
		y = previousY;
	}
	return runs.reverse();
}

/**
 * The changes between two texts, in the order of the old text, each as `smallestChange` gives it. The
 * lines that both texts have stay out of them, so a cursor in such a line keeps its place.
 */
export function smallestChanges(before: string, after: string): TextChange[] {
	const whole = smallestChange(before, after);
	if (!whole) return [];
	const oldLines = before.split(/(?<=\n)/);
	const newLines = after.split(/(?<=\n)/);
	const runs = differingRuns(oldLines, newLines);
	if (!runs) return [whole];

	const oldStarts = [0];
	for (const line of oldLines) oldStarts.push(oldStarts[oldStarts.length - 1]! + line.length);
	const changes: TextChange[] = [];
	const add = (at: number, removed: string, added: string) => {
		const change = smallestChange(removed, added);
		if (change) changes.push({ from: at + change.from, to: at + change.to, insert: change.insert });
	};
	for (const run of runs) {
		const removed = oldLines.slice(run.before, run.before + run.removed);
		const added = newLines.slice(run.after, run.after + run.added);
		// As many lines as before: each line has its own change.
		if (removed.length === added.length) {
			removed.forEach((line, i) => add(oldStarts[run.before + i]!, line, added[i]!));
		} else {
			add(oldStarts[run.before]!, removed.join(''), added.join(''));
		}
	}
	return changes;
}

export const withLineEndings = (text: string, lineEnding: '\n' | '\r\n'): string =>
	text.replace(/\r\n|\r|\n/g, lineEnding);
