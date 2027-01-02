/** Says in the first line of the question file that Claude needs the user in another place, and asks for the signal. */
import { isOneLine, stateLine } from '../stateLine';
import { waitStep, type WaitStep } from './command';
import { factsOf, lookAtEnd, type Round, withNeeds } from './dialogue';
import { readMemory, runningMemory, saveMemory } from './memory';
import { checkedMinutes } from './minutes';
import { calledBy, type Outside, Refusal } from './outside';
import { readQuestions, writeStateLine } from './questionFile';
import type { Windows } from './windows';

export interface OtherPlace {
	/** The path of the question file. */
	file: string;
	/** Where Claude waits, in simple English, for example "the terminal". */
	where: string;
	/** What the user has to do there, in simple English, for example "start the trial". */
	task: string;
	/** How long Claude needs after that. */
	minutesAfter?: number;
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

/**
 * Notes that the user has the turn from now on. Another bridge can have finished the work, or handed over a new round, since
 * the first look. So this reads the memory again, and changes only its own entries.
 */
async function noteTurn(path: string, round: Round | undefined, minutes: number | undefined, outside: Outside): Promise<void> {
	const dialogue = await readMemory(path);
	const isSameRound = dialogue?.round?.number === round?.number && dialogue?.round?.pr === round?.pr;
	if (!dialogue || dialogue.state !== 'read' || !isSameRound) return;
	await saveMemory({ path, dialogue: { ...withNeeds(dialogue, minutes), ...calledBy(outside), asked: outside.now() } }, outside);
}

export async function elsewhere(asked: OtherPlace, windows: Windows, outside: Outside): Promise<Told> {
	const line = lineFor(asked);
	const minutes = asked.minutesAfter === undefined ? undefined : checkedMinutes('minutesAfter', asked.minutesAfter);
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
		// The known text in the memory stays as it is: it is the one without its first line.
		await noteTurn(path, dialogue.round, minutes, outside);
		return { is: 'written', file, signal: (await windows.playSignal(file)) ? 'asked' : 'no window' };
	}
}
