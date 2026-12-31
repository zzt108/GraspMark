/** Says in the first line of the question file that Claude needs the user in another place, and asks for the signal. */
import { isOneLine, stateLine } from '../questionRound';
import { waitStep, type WaitStep } from './command';
import { factsOf, lookAtEnd } from './dialogue';
import { runningMemory } from './memory';
import { type Outside, Refusal } from './outside';
import { readQuestions, writeStateLine } from './questionFile';
import type { Windows } from './windows';

export interface OtherPlace {
	/** The path of the question file. */
	file: string;
	/** Where Claude waits, in simple English, for example "the terminal". */
	where: string;
	/** What the user has to do there, in simple English, for example "start the trial". */
	task: string;
}

export type Told =
	/** `signal`: whether a window was there to give it. A command that waits for a correction goes on. */
	| { is: 'written'; file: string; signal: 'asked' | 'no window' }
	/** The user changes the answers, and has not sent them. */
	| ({ is: 'paused'; file: string } & WaitStep)
	/** The file holds an answer that Claude has not read. */
	| { is: 'answered'; file: string; next: 'take' }
	/** The file holds a round that the bridge does not know. `place` says what to do. */
	| { is: 'replaced'; file: string; next: 'place' };

/** Signs that could end the bold type too early, or begin something that ends only in the task. Whole code stays. */
const LOOSE_SIGN = /(`+)[^`]+\1(?!`)|[`*[<]|\\(?=[!-/:-@[-`{-~]|$)/g;

/** The words without the end of a sentence, because the bridge writes the full stop itself. */
function wordsOf(name: 'where' | 'task', text: string): string {
	const words = text.trim().replace(/[\s.!?…]+$/, '');
	if (!words || !isOneLine(text)) throw new Refusal(`"${name}" has to be one line that is not empty, in simple English.`);
	// The user would not see such a text, and it could be the sign of a done box.
	if (words.includes('<!--')) throw new Refusal(`"${name}" must have no HTML comment, because the user does not see it.`);
	return words;
}

function lineFor({ where, task }: OtherPlace): string {
	const place = wordsOf('where', where).replace(LOOSE_SIGN, (sign, code?: string) => (code ? sign : `\\${sign}`));
	return stateLine('⏳', `WAITING FOR YOU ELSEWHERE: ${place}.`, `One task: ${wordsOf('task', task)}.`)!;
}

export async function elsewhere(asked: OtherPlace, windows: Windows, outside: Outside): Promise<Told> {
	const line = lineFor(asked);
	for (;;) {
		const { path, dialogue } = await runningMemory(asked.file, outside);
		const { file } = dialogue;
		const found = await readQuestions(file, outside.pause);
		if (!found) throw new Refusal('The question file does not exist. If the user has deleted it, call "place".');
		const look = lookAtEnd(dialogue, factsOf(found.toString('utf8')));
		if (look === 'answered') return { is: look, file, next: 'take' };
		if (look === 'replaced') return { is: look, file, next: 'place' };
		if (dialogue.state !== 'read') {
			throw new Refusal('Claude has not read the answers of this round, so its first line stays. "elsewhere" works only after "take".');
		}
		if (look === 'written') throw new Refusal('The file holds a new round that was not handed over. Call "hand_over" first.');
		if (look === 'paused') return { is: look, file, ...waitStep(path, outside, true) };
		// Somebody has saved the file meanwhile, and this can be an answer of the user.
		if (!writeStateLine(file, found, line)) continue;
		// The memory stays as it is: it knows the text without its first line.
		return { is: 'written', file, signal: (await windows.playSignal(file)) ? 'asked' : 'no window' };
	}
}
