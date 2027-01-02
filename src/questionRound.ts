/**
 * The text of a question file: the heading of its round, and whether the user can answer and send it. Knows neither
 * VS Code nor the disk. Its first line is in `stateLine.ts`.
 */
import { findDoneBox, SEND_SIGN } from './doneBox';
import { type GuidedStep, guidedSteps, STEP_SIGNS, type StepFault } from './guidedSteps';
import { withPlainLineEnds } from './headings';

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

const plainText = (text: string) => withPlainLineEnds(text.replace(/^\uFEFF/, ''));

export interface RoundToCheck {
	/** How the heading has to begin, see `headingBeginning`. */
	beginning: string;
	/** Whether Claude has already read the answers of the round that is in the file. */
	isRead: boolean;
}

/**
 * The reason that comes alone: the answers are there already. Claude would repair the text for any other reason, and
 * write over them.
 */
export function reasonAlone(text: string, { isRead }: RoundToCheck): string | undefined {
	if (isRead) return 'The answers of this round were already read. Call "place" for the next round.';
	return findDoneBox(plainText(text))?.ticked ? 'The user has already answered. Call "take" to read the answers.' : undefined;
}

/**
 * Why the file cannot be handed over to the user; empty when it can. A reason names the heading of a step, so it is
 * for Claude and not for a log.
 */
export function reasonsAgainst(text: string, round: RoundToCheck): string[] {
	const alone = reasonAlone(text, round);
	if (alone) return [alone];
	const plain = plainText(text);
	return [
		...reasonsOfHeading(plain, round.beginning),
		...reasonsOfDoneBox(plain),
		...guidedSteps(plain).flatMap(reasonsOfStep),
	];
}
