/**
 * The text of a question file: its state line, the heading of its round, and whether the user can answer and send it.
 * Knows neither VS Code nor the disk.
 */
import { findDoneBox, SEND_SIGN } from './doneBox';
import { type GuidedStep, guidedSteps, STEP_SIGNS, type StepFault } from './guidedSteps';
import { withPlainLineEnds } from './headings';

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

/** Whether the first line is a state line, and not the heading or another quote. */
export function hasStateLine(text: string): boolean {
	return STATE_LINE.test(firstLineOf(text).line);
}

/** The text with this state line in the place of its old one, or in front. Every other byte stays. */
export function withStateLine(text: string, state: string): string {
	const { mark, line, end, rest } = firstLineOf(text);
	if (STATE_LINE.test(line)) return mark + state + end + rest;
	const newEnd = end || '\n';
	// Without an empty line, a quote below would become a part of the state line.
	return mark + state + newEnd + (line.trim() === '' ? '' : newEnd) + line + end + rest;
}

/** What the headings call a piece of work. Its own name counts only while there is no pull request. */
export const nameOfWork = ({ work, pr }: { work: string; pr?: number }) => (pr === undefined ? work : `PR ${pr}`);

/** How the heading of a round has to begin, for example `# PR 25, round 3: ` for the pattern `{work}, round {n}`. */
export function headingBeginning(pattern: string, work: Parameters<typeof nameOfWork>[0], round: number): string {
	const values: Record<string, string> = { work: nameOfWork(work), n: String(round) };
	return `# ${pattern.replace(/\{(work|n)\}/g, (_whole, name: string) => values[name]!)}: `;
}

/**
 * The heading that names the round. As in the scripts of the skill, this is the first line with `# `, also in a code
 * block. `text` has `\n` as line ending.
 */
export function headingOf(text: string): string | undefined {
	return /^# .*$/m.exec(text)?.[0].replace(/[ \t]+$/, '');
}

function reasonsOfHeading(text: string, beginning: string): string[] {
	const heading = headingOf(text);
	if (heading?.startsWith(beginning)) return [];
	const what = heading === undefined ? 'The file has no heading.' : 'The heading does not name this round.';
	return [`${what} It has to begin with "${beginning}", and the topic follows.`];
}

function reasonsOfDoneBox(text: string): string[] {
	const box = findDoneBox(text);
	if (!box) return [`The file has no done box. Its last line has to be a task with the sign ${SEND_SIGN}, outside of code blocks.`];
	const end = text.indexOf('\n', box.sign);
	const isLast = end < 0 || text.slice(end).trim() === '';
	return isLast ? [] : ['There is text behind the done box. The done box has to be the last line.'];
}

function reasonOfFault({ heading }: GuidedStep, { sign, is }: StepFault): string {
	const step = `The step "${heading}"`;
	const written = STEP_SIGNS[sign];
	if (is === 'empty') return `${step} does not say what the user sees: the line with the sign ${written} has only a label.`;
	if (is === 'repeated') return `${step} has the sign ${written} more than once.`;
	return sign === 'expect'
		? `${step} does not say what the user sees. The line that says it needs the sign ${written}.`
		: `${step} has no task with the sign ${written}.`;
}

function reasonsOfStep(step: GuidedStep): string[] {
	const isMissing = ({ sign, is }: StepFault) => is === 'missing' && sign !== 'expect';
	const missing = step.faults.filter(isMissing);
	if (missing.length < 2) return step.faults.map((fault) => reasonOfFault(step, fault));
	const others = step.faults.filter((fault) => !isMissing(fault));
	// One reason for both, because the user has one problem: a step without buttons.
	return [
		`The step "${step.heading}" has no buttons: it needs a task with the sign ${STEP_SIGNS.ok} and one with ${STEP_SIGNS.other}.`,
		...others.map((fault) => reasonOfFault(step, fault)),
	];
}

export interface RoundToCheck {
	/** How the heading has to begin, see `headingBeginning`. */
	beginning: string;
	/** Whether Claude has already read the answers of the round that is in the file. */
	isRead: boolean;
}

/**
 * Why the file cannot be handed over to the user; empty when it can. A reason names the heading of a step, so it is
 * for Claude and not for a log.
 */
export function reasonsAgainst(text: string, { beginning, isRead }: RoundToCheck): string[] {
	const plain = withPlainLineEnds(text.replace(/^\uFEFF/, ''));
	// These two come alone. Else Claude would repair the text and write over the answers.
	if (isRead) return ['The answers of this round were already read. Call "place" for the next round.'];
	if (findDoneBox(plain)?.ticked) return ['The user has already answered. Call "take" to read the answers.'];
	return [
		...reasonsOfHeading(plain, beginning),
		...reasonsOfDoneBox(plain),
		...guidedSteps(plain).flatMap(reasonsOfStep),
	];
}
