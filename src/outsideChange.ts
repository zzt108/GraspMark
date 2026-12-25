/**
 * Joins what the user typed with a change from outside, line by line, as git does. Knows only texts:
 * neither editor, view nor messages.
 */
import { differingRuns, type Run, smallestChanges, type TextChange } from './textChange';

export interface Joined {
	/** The text that holds both. */
	text: string;
	/** Bring the user's text to the version from outside, with everything else that the user typed. */
	changes: TextChange[];
	/**
	 * Where both changed the same line: put the user's lines below the ones from outside. The
	 * positions are those of the text after `changes`.
	 */
	kept: TextChange[];
	/** Where a position of the user's text is in the joined text. */
	place(position: number): number;
}

/** Lines of the user's text that lines from outside replace. */
interface Hunk {
	from: number;
	to: number;
	lines: string[];
	/** Changed on both sides: the lines of the user that go below. */
	own: number[];
}

/** Spaces at the end of a line are not a text of their own. */
const sameLine = (a: string, b: string) => a.trimEnd() === b.trimEnd();
const sameLines = (a: string[], b: string[]) => a.length === b.length && a.every((line, i) => sameLine(line, b[i]!));

/** What one side changed, in pieces as small as possible: line by line where the lines have partners. */
function changedRuns(base: string[], changed: string[]): Run[] {
	const trimmed = (lines: string[]) => lines.map((line) => line.trimEnd());
	const runs = differingRuns(trimmed(base), trimmed(changed)) ?? [betweenEqualEnds(base, changed)];
	return runs.flatMap((run) => {
		if (run.added !== 0 && run.added !== run.removed) return [run];
		const added = run.added === 0 ? 0 : 1;
		return Array.from({ length: run.removed }, (_, i) => ({
			before: run.before + i,
			removed: 1,
			after: run.after + i * added,
			added,
		}));
	});
}

/** For texts that differ too much to be compared: one run from the first to the last difference. */
function betweenEqualEnds(base: string[], changed: string[]): Run {
	const shorter = Math.min(base.length, changed.length);
	let start = 0;
	while (start < shorter && sameLine(base[start]!, changed[start]!)) start++;
	let end = 0;
	while (end < shorter - start && sameLine(base[base.length - 1 - end]!, changed[changed.length - 1 - end]!)) end++;
	return { before: start, removed: base.length - start - end, after: start, added: changed.length - start - end };
}

/** What has to be replaced in the user's lines. */
function hunksOf(base: string[], user: string[], outside: string[]): Hunk[] {
	const userRuns = changedRuns(base, user);
	const outsideRuns = changedRuns(base, outside);
	const hunks: Hunk[] = [];
	// The next run of each side. Taking runs out of a long array would be slow.
	let nextUser = 0;
	let nextOutside = 0;
	// The next line of each text.
	let b = 0;
	let u = 0;
	let o = 0;
	for (;;) {
		const next = Math.min(userRuns[nextUser]?.before ?? base.length, outsideRuns[nextOutside]?.before ?? base.length);
		for (; b < next; b++, u++, o++) {
			// Differs only in the spaces at its end. Those that the user typed stay.
			if (user[u] === base[b] && outside[o] !== base[b]) {
				hunks.push({ from: u, to: u + 1, lines: [outside[o]!], own: [] });
			}
		}
		if (nextUser === userRuns.length && nextOutside === outsideRuns.length) return hunks;

		const isNewHere = (run: Run | undefined) => run?.before === b && run.removed === 0;
		const newOutside = isNewHere(outsideRuns[nextOutside]) ? outsideRuns[nextOutside++] : undefined;
		const newByUser = isNewHere(userRuns[nextUser]) ? userRuns[nextUser++] : undefined;
		if (newOutside || newByUser) {
			// New lines touch no other line. Both at the same place: the ones from outside come first.
			const lines = outside.slice(o, o + (newOutside?.added ?? 0));
			const userLines = user.slice(u, u + (newByUser?.added ?? 0));
			if (newOutside && !sameLines(lines, userLines)) hunks.push({ from: u, to: u, lines, own: [] });
			o += lines.length;
			u += userLines.length;
			continue;
		}

		// All changes that share a line with each other.
		let end = b + 1;
		const own: number[] = [];
		let userEnd = u;
		let outsideEnd = o;
		let changedByUser = false;
		let changedOutside = false;
		for (;;) {
			const userRun = userRuns[nextUser];
			const outsideRun = outsideRuns[nextOutside];
			if (userRun && userRun.before < end) {
				nextUser++;
				for (let i = 0; i < userRun.added; i++) own.push(userRun.after + i);
				userEnd += userRun.added - userRun.removed;
				end = Math.max(end, userRun.before + userRun.removed);
				changedByUser = true;
			} else if (outsideRun && outsideRun.before < end) {
				nextOutside++;
				outsideEnd += outsideRun.added - outsideRun.removed;
				end = Math.max(end, outsideRun.before + outsideRun.removed);
				changedOutside = true;
			} else break;
		}
		userEnd += end - b;
		outsideEnd += end - b;
		const lines = outside.slice(o, outsideEnd);
		// Deleted outside: the user's lines stay where they are.
		const nothingToAdd = lines.length === 0 && own.length === userEnd - u;
		if (!changedByUser) {
			hunks.push({ from: u, to: userEnd, lines, own: [] });
		} else if (changedOutside && !(nothingToAdd && own.length) && !sameLines(lines, user.slice(u, userEnd))) {
			hunks.push({ from: u, to: userEnd, lines, own });
		}
		b = end;
		u = userEnd;
		o = outsideEnd;
	}
}

// Inside this file every line ends with "\n", also the last one, so that all lines are alike.
const withLineEnds = (lines: string[]) => lines.map((line) => `${line}\n`).join('');

/** The same changes for the text as it is, whose last line has no "\n". `length` counts that "\n". */
function withoutLastLineEnd(changes: TextChange[], length: number): TextChange[] {
	const rest = [...changes];
	const last = { from: length, to: length, insert: '' };
	const isInTheEnd = () => rest.length > 0 && rest[rest.length - 1]!.to === last.from;
	while (isInTheEnd() && (last.from === length || (last.insert === '' && rest[rest.length - 1]!.insert === ''))) {
		const change = rest.pop()!;
		last.from = change.from;
		last.insert = change.insert + last.insert;
	}
	if (last.from === length && last.insert === '') return rest;
	const to = Math.max(0, length - 1);
	if (last.insert !== '') {
		const text = last.insert.slice(0, -1);
		const isBehindTheText = last.from === length && length > 0;
		return [...rest, isBehindTheText ? { from: to, to, insert: `\n${text}` } : { from: last.from, to, insert: text }];
	}
	// The last line is gone, so the line before it loses its "\n".
	if (isInTheEnd()) {
		const before = rest.pop()!;
		return [...rest, { ...before, insert: before.insert.slice(0, -1) }, { from: last.from, to, insert: '' }];
	}
	return [...rest, { from: Math.max(0, last.from - 1), to, insert: '' }];
}

/** Where the position is after the changes. A line that is only pushed down takes its cursor with it. */
function movedBy(changes: TextChange[], position: number, isLineStart: boolean): number {
	let moved = position;
	for (const { from, to, insert } of changes) {
		if (from > position) break;
		const pushesLineDown = isLineStart && from === position && to === position && insert.endsWith('\n');
		if (to < position || (to === position && from < to) || pushesLineDown) {
			moved += insert.length - (to - from);
		} else if (from < position) {
			return moved - (position - from);
		}
	}
	return moved;
}

/** `base` is the text that both the user and the outside change started from. */
export function joinOutsideChange(base: string, user: string, outside: string): Joined {
	const userLines = user.split('\n');
	const hunks = hunksOf(base.split('\n'), userLines, outside.split('\n'));

	const starts = [0];
	for (const line of userLines) starts.push(starts[starts.length - 1]! + line.length + 1);

	const changes: TextChange[] = [];
	const kept: TextChange[] = [];
	const ownLines = new Map<number, number>();
	/** How much longer the text before a hunk has become, without and with the user's lines below. */
	let longer = 0;
	let longerWithKept = 0;
	for (const { from, to, lines, own } of hunks) {
		const start = starts[from]!;
		const before = user.slice(start, starts[to]!) + (to === userLines.length && from < to ? '\n' : '');
		const after = withLineEnds(lines);
		if (own.length) {
			// Whole lines: undoing the user's typing later must not take letters out of them.
			changes.push({ from: start, to: starts[to]!, insert: after });
			const insert = withLineEnds(own.map((line) => userLines[line]!));
			kept.push({ from: start + longer + after.length, to: start + longer + after.length, insert });
			let at = start + longerWithKept + after.length;
			for (const line of own) {
				ownLines.set(line, at);
				at += userLines[line]!.length + 1;
			}
			longerWithKept += insert.length;
		} else {
			for (const change of smallestChanges(before, after)) {
				changes.push({ from: start + change.from, to: start + change.to, insert: change.insert });
			}
		}
		longer += after.length - before.length;
		longerWithKept += after.length - before.length;
	}

	const length = user.length + 1;
	const realChanges = withoutLastLineEnd(changes, length);
	const realKept = withoutLastLineEnd(kept, length + longer);
	const text = applyChanges(applyChanges(user, realChanges), realKept);
	return {
		text,
		changes: realChanges,
		kept: realKept,
		place(position) {
			let line = 0;
			while (starts[line + 1]! <= position) line++;
			const column = position - starts[line]!;
			const own = ownLines.get(line);
			if (own !== undefined) return own + column;
			const moved = movedBy(changes, position, column === 0);
			const added = kept.filter(({ from }) => from <= moved).reduce((sum, { insert }) => sum + insert.length, 0);
			return Math.min(moved + added, text.length);
		},
	};
}

/** The text after the changes, which are in its order and do not overlap. */
export function applyChanges(text: string, changes: TextChange[]): string {
	let result = '';
	let at = 0;
	for (const { from, to, insert } of changes) {
		result += text.slice(at, from) + insert;
		at = to;
	}
	return result + text.slice(at);
}
