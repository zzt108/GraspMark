/** Reads the answers of the user for Claude, and says so in the first line of the question file. */
import { promises } from 'fs';
import { guidedSteps, type GuidedStep } from '../guidedSteps';
import { plainText } from '../headings';
import { stateLine } from '../stateLine';
import { waitStep, type WaitStep } from './command';
import { answersRead, factsOf, isOtherRound, roundIn, withSent } from './dialogue';
import { runningMemory, saveMemory } from './memory';
import { calledBy, type Outside, Refusal } from './outside';
import { readQuestions, writeStateLine } from './questionFile';

const ANSWERS_READ = stateLine('✅', 'ANSWERS READ.', 'Claude works on them.')!;

export type Taken =
	/** Claude waits all the same while it works, so that it learns of a correction. */
	| ({
			is: 'taken';
			file: string;
			round?: number;
			/** The whole file as the user has sent it. */
			text: string;
			steps: Pick<GuidedStep, 'heading' | 'answer' | 'remark'>[];
	  } & WaitStep)
	/** The done box is not ticked. */
	| ({ is: 'paused'; file: string } & WaitStep)
	/** The file holds a round that the bridge does not know. `place` says what to do. */
	| { is: 'replaced'; file: string; next: 'place' };

function stepsIn(text: string) {
	const steps = guidedSteps(plainText(text));
	return steps.map(({ heading, answer, remark }) => ({ heading, answer, remark }));
}

/** When the user has sent the answers: the time of the file. One from before the question is wrong, and so is a later one than now. */
function sentAt(changed: number, asked: number | undefined, now: number): number {
	return changed < (asked ?? 0) ? now : Math.min(Math.round(changed), now);
}

export async function take(asked: string, outside: Outside): Promise<Taken> {
	const { path, dialogue } = await runningMemory(asked, outside);
	const { file } = dialogue;
	for (;;) {
		const sent = await readQuestions(file, outside.pause);
		if (!sent) throw new Refusal('The question file does not exist. If the user has deleted it, call "place".');
		const text = sent.toString('utf8');
		const facts = factsOf(text);
		if (isOtherRound(facts, [dialogue.round, dialogue.next])) return { is: 'replaced', file, next: 'place' };
		if (facts.box !== 'ticked') return { is: 'paused', file, ...waitStep(path, outside, true) };
		// Before the bridge writes, because that changes the time.
		const { mtimeMs } = await promises.stat(file);
		const written = writeStateLine(file, sent, ANSWERS_READ);
		// Somebody has saved the file meanwhile.
		if (!written) continue;
		// Only now, so that the answers count as read only when the writing has worked.
		const now = outside.now();
		const read = withSent(answersRead(dialogue, written.toString('utf8'), now), sentAt(mtimeMs, dialogue.asked, now));
		await saveMemory({ path, dialogue: { ...read, ...calledBy(outside) } }, outside);
		const round = roundIn(dialogue, facts)?.number;
		return { is: 'taken', file, round, text, steps: stepsIn(text), ...waitStep(path, outside) };
	}
}
