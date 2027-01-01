/**
 * Finds the steps of a manual check in a text. The bridge and the page both use it, so it knows neither Node.js nor a
 * DOM. All places are counted from the start of the text.
 */
import { findDoneBox, TASK } from './doneBox';
import { outlineOf } from './headings';

/** The hidden signs of a step. The first three mark tasks, the last one the line that says what the user sees. */
export const STEP_SIGNS = {
	ok: '<!-- graspmark:ok -->',
	other: '<!-- graspmark:other -->',
	checked: '<!-- graspmark:checked -->',
	expect: '<!-- graspmark:expect -->',
};

export type StepSign = keyof typeof STEP_SIGNS;
type TaskSign = Exclude<StepSign, 'expect'>;

export interface StepFault {
	sign: StepSign;
	/** `empty`: the line of the sign `expect` says nothing. */
	is: 'missing' | 'repeated' | 'empty';
}

/** A task with a sign of the step. */
export interface StepTask {
	sign: TaskSign;
	isTicked: boolean;
	/** Where its line begins and ends. */
	from: number;
	to: number;
	/** The place of the letter between the brackets. */
	letter: number;
}

export interface GuidedStep {
	/** What a reader sees of the heading. Empty when none stands above the step. */
	heading: string;
	/** `checked`: Claude has carried out the step, and the user has not answered. */
	answer: 'ok' | 'other' | 'both' | 'checked' | 'open';
	/** The text below the boxes. */
	remark: string;
	/** In the order of the text. */
	tasks: StepTask[];
	/** Where it begins: at its heading, if it has one. */
	from: number;
	/** The end of its last line that is not empty, apart from the done box. */
	end: number;
	/** Everything that is wrong with the signs. */
	faults: StepFault[];
	/** Without its two boxes it has no buttons. A fault that only the sign `expect` has is no damage. */
	isDamaged: boolean;
}

interface Line {
	text: string;
	from: number;
	isCode: boolean;
	isDoneBox: boolean;
}

interface Section {
	heading: string;
	from: number;
	lines: Line[];
}

const TASK_SIGNS: TaskSign[] = ['ok', 'other', 'checked'];

/** The parts of a text that begin with a heading of any level, and the part above the first one. */
function sectionsOf(text: string): Section[] {
	const { headings, code } = outlineOf(text);
	const doneBox = findDoneBox(text);
	const sections: Section[] = [{ heading: '', from: 0, lines: [] }];
	let from = 0;
	for (const line of text.split('\n')) {
		const to = from + line.length;
		const isHere = (place: number) => from <= place && place <= to;
		const heading = headings.find((one) => isHere(one.from));
		if (heading) sections.push({ heading: heading.text, from, lines: [] });
		sections[sections.length - 1]!.lines.push({
			text: line,
			from,
			isCode: code.some((block) => block.from <= to && from < block.to),
			isDoneBox: doneBox !== undefined && isHere(doneBox.letter),
		});
		from = to + 1;
	}
	return sections;
}

/** The task of a step in each line that has one. A line has one box, so only one sign counts there. */
function tasksIn(lines: Line[]): StepTask[] {
	return lines.flatMap(({ text, from, isCode }) => {
		const task = isCode ? undefined : TASK.exec(text);
		const sign = TASK_SIGNS.find((name) => text.includes(STEP_SIGNS[name]));
		if (!task || !sign) return [];
		return [{ sign, isTicked: task[1] !== ' ', from, to: from + text.length, letter: from + task[0].length - 3 }];
	});
}

/** Whether a sign of a step is there at all, also one outside of a task: then the user should get the two buttons. */
function hasSign(lines: Line[]): boolean {
	return lines.some(({ text, isCode }) => !isCode && Object.values(STEP_SIGNS).some((sign) => text.includes(sign)));
}

function answerOf(tasks: StepTask[]): GuidedStep['answer'] {
	const isTicked = (sign: TaskSign) => tasks.some((task) => task.sign === sign && task.isTicked);
	if (isTicked('ok')) return isTicked('other') ? 'both' : 'ok';
	if (isTicked('other')) return 'other';
	return isTicked('checked') ? 'checked' : 'open';
}

/** Whether a line says more than a bold label such as `**You should see:**`. */
function saysSomething(line: string): boolean {
	const text = line
		.replace(/<!--.*?-->/g, '')
		.replace(/^[\s>#]*(?:(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?/, '')
		.replace(/(\*\*|__)(?=\S).*?\S\1/g, '');
	// The colon can stand behind the bold label.
	return /[^\s:.]/.test(text);
}

function faultsOf(tasks: StepTask[], lines: Line[]): StepFault[] {
	const faults: StepFault[] = [];
	for (const sign of TASK_SIGNS) {
		const count = tasks.filter((task) => task.sign === sign).length;
		if (count === 0 && sign !== 'checked') faults.push({ sign, is: 'missing' });
		if (count > 1) faults.push({ sign, is: 'repeated' });
	}
	const { expect } = STEP_SIGNS;
	const expected = lines.filter(({ text, isCode }) => !isCode && text.includes(expect)).map(({ text }) => text);
	const count = expected.join('\n').split(expect).length - 1;
	if (count === 0) faults.push({ sign: 'expect', is: 'missing' });
	else if (count > 1) faults.push({ sign: 'expect', is: 'repeated' });
	else if (!saysSomething(expected[0]!)) faults.push({ sign: 'expect', is: 'empty' });
	return faults;
}

function remarkOf(tasks: StepTask[], lines: Line[]): string {
	if (tasks.length === 0) return '';
	const { to } = tasks[tasks.length - 1]!;
	return lines
		.filter(({ from, isDoneBox }) => from > to && !isDoneBox)
		.map(({ text }) => text)
		.join('\n')
		.trim();
}

function endOf({ from, lines }: Section): number {
	const last = lines.filter(({ text, isDoneBox }) => text.trim() !== '' && !isDoneBox).pop();
	return last ? last.from + last.text.length : from;
}

/** The steps of a text, also the damaged ones. `text` has `\n` as line ending. */
export function guidedSteps(text: string): GuidedStep[] {
	// Most texts have no step, and reading the blocks takes a moment.
	if (!Object.values(STEP_SIGNS).some((sign) => text.includes(sign))) return [];
	return sectionsOf(text).flatMap((section) => {
		const { heading, from, lines } = section;
		if (!hasSign(lines)) return [];
		const tasks = tasksIn(lines);
		const faults = faultsOf(tasks, lines);
		const isDamaged = faults.some(({ sign }) => sign !== 'expect');
		return [{ heading, answer: answerOf(tasks), remark: remarkOf(tasks, lines), tasks, from, end: endOf(section), faults, isDamaged }];
	});
}
