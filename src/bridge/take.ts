/** Reads the answers of the user for Claude, and says so in the first line of the question file. */
import { guidedSteps, type GuidedStep } from '../guidedSteps';
import { withPlainLineEnds } from '../headings';
import { stateLine } from '../questionRound';
import { waitStep, type WaitStep } from './command';
import { answersRead, factsOf, isOtherRound, roundIn } from './dialogue';
import { memoryOfFile, saveMemory } from './memory';
import { type Outside, Refusal } from './outside';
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
	const steps = guidedSteps(withPlainLineEnds(text.replace(/^\uFEFF/, '')));
	return steps.map(({ heading, answer, remark }) => ({ heading, answer, remark }));
}

export async function take(asked: string, outside: Outside): Promise<Taken> {
	const memory = await memoryOfFile(asked, outside);
	if (!memory) throw new Refusal('The bridge does not know this file. Call "place" first.');
	const { path, dialogue } = memory;
	const { file } = dialogue;
	if (dialogue.state === 'finished') throw new Refusal('The work of this file is finished. Call "place" for a new round.');
	for (;;) {
		const sent = await readQuestions(file, outside.pause);
		if (!sent) throw new Refusal('The question file does not exist. If the user has deleted it, call "place".');
		const text = sent.toString('utf8');
		const facts = factsOf(text);
		if (isOtherRound(facts, [dialogue.round, dialogue.next])) return { is: 'replaced', file, next: 'place' };
		if (facts.box !== 'ticked') return { is: 'paused', file, ...waitStep(path, outside, true) };
		const written = writeStateLine(file, sent, ANSWERS_READ);
		// Somebody has saved the file meanwhile.
		if (!written) continue;
		// Only now, so that the answers count as read only when the writing has worked.
		await saveMemory({ path, dialogue: answersRead(dialogue, written.toString('utf8')) }, outside);
		const round = roundIn(dialogue, facts)?.number;
		return { is: 'taken', file, round, text, steps: stepsIn(text), ...waitStep(path, outside) };
	}
}
