/** Hands a round that Claude has written to the user: checks it, says in its first line who has the turn, and opens it. */
import { reasonsAgainst, stateLine } from '../questionRound';
import { waitStep, type WaitStep } from './command';
import { factsOf, handedOver, roundToCheck } from './dialogue';
import { memoryOfFile, saveMemory } from './memory';
import { type Outside, Refusal } from './outside';
import { readQuestions, writeStateLine } from './questionFile';
import type { Opening, Windows } from './windows';

const WAITING = stateLine('⏳', 'WAITING FOR YOU.', 'Press Send when you have finished.')!;

export type HandedOver =
	/** The user can answer, also when the page is not there. Claude then names the file in the chat, and waits all the same. */
	| ({ file: string; round: number } & Opening & WaitStep)
	/** Nothing has changed. Each reason says what to do. */
	| { is: 'refused'; file: string; reasons: string[] };

export async function handOver(asked: string, windows: Windows, outside: Outside): Promise<HandedOver> {
	const memory = await memoryOfFile(asked, outside);
	if (!memory) throw new Refusal('The bridge does not know this file. Call "place" first.');
	const { path, dialogue } = memory;
	const { file } = dialogue;
	if (dialogue.state === 'finished') throw new Refusal('The work of this file is finished. Call "place" for a new round.');
	for (;;) {
		const found = await readQuestions(file, outside.pause);
		if (!found) throw new Refusal('The question file does not exist. If you have written it already, the user has deleted it: call "place".');
		const text = found.toString('utf8');
		const reasons = reasonsAgainst(text, roundToCheck(dialogue, factsOf(text)));
		if (reasons.length > 0) return { is: 'refused', file, reasons };
		const written = writeStateLine(file, found, WAITING);
		// Somebody has saved the file meanwhile, and this can be the answer of the user.
		if (!written) continue;
		const handed = handedOver(dialogue, written.toString('utf8'));
		// Before the page opens, so that the round counts whatever the window does.
		await saveMemory({ path, dialogue: handed }, outside);
		return { file, round: handed.round!.number, ...(await windows.open(file)), ...waitStep(path, outside) };
	}
}
