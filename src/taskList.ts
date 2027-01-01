/** Counts the tasks of a Markdown text. Knows neither VS Code nor the disk. */
import { GFM, parser } from '@lezer/markdown';
import { SEND_SIGN } from './doneBox';
import { outlineOf, withPlainLineEnds } from './headings';

/** Only at the beginning of a line: an indented task is a part of another one. */
const TASK = /^[-*+] \[([ xX])\] (?=.*\S)/;
const LONGEST_TITLE = 80;

const markdown = parser.configure([GFM]);

export interface TaskCount {
	ticked: number;
	all: number;
	/** The first task without a tick. Its line is counted from 1. */
	next?: { title: string; line: number };
}

/** The first bold text, without its signs; nothing when there is none. */
function firstBold(text: string): string | undefined {
	let bold: string | undefined;
	markdown.parse(text).iterate({
		enter: ({ name, node }) => {
			if (bold === undefined && name === 'StrongEmphasis') bold = text.slice(node.firstChild!.to, node.lastChild!.from);
			return bold === undefined;
		},
	});
	return bold;
}

/** As it is written, also if it holds other Markdown. */
const titleOf = (text: string) => firstBold(text) ?? [...text].slice(0, LONGEST_TITLE).join('').trimEnd();

/** The tasks outside of code blocks, without the done box of a question file. */
export function tasksIn(text: string): TaskCount {
	const plain = withPlainLineEnds(text.replace(/^\uFEFF/, ''));
	const { code } = outlineOf(plain);
	const isCode = (at: number) => code.some(({ from, to }) => from <= at && at < to);
	const count: TaskCount = { ticked: 0, all: 0 };
	let from = 0;
	plain.split('\n').forEach((line, index) => {
		const [box, letter] = TASK.exec(line) ?? [];
		if (box && !line.includes(SEND_SIGN) && !isCode(from)) {
			count.all++;
			if (letter !== ' ') count.ticked++;
			else count.next ??= { title: titleOf(line.slice(box.length).trim()), line: index + 1 };
		}
		from += line.length + 1;
	});
	return count;
}
