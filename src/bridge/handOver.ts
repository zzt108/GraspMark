/** Hands a round that Claude has written to the user: checks it, says in its first line who has the turn, and opens it. */
import { reasonAlone, reasonsAgainst } from '../questionRound';
import { WAITING_FOR_YOU } from '../stateLine';
import { waitStep, type WaitStep } from './command';
import { factsOf, handedOver, roundToCheck, withNeeds } from './dialogue';
import type { CheckedDiagrams } from './diagrams/checkFile';
import { faultLines, notCheckedLines } from './diagrams/diagramLines';
import { runningMemory, saveMemory } from './memory';
import { checkedMinutes } from './minutes';
import { calledBy, type Outside, Refusal } from './outside';
import { readQuestions, writeStateLine } from './questionFile';
import type { Opening, Windows } from './windows';

/** Checks the diagrams in `text`, the content of `file`. */
export type CheckDiagrams = (file: string, text: string) => Promise<CheckedDiagrams>;

/** The diagrams that were not checked, and why. Missing when there are none. */
interface NotChecked {
	notChecked?: string[];
}

export interface RoundToHandOver {
	/** The path of the question file. */
	file: string;
	/** How long Claude needs after the answers. */
	minutesAfter?: number;
}

export type HandedOver =
	/** The user can answer, also when the page is not there. Claude then names the file in the chat, and waits all the same. */
	| ({ file: string; round: number } & NotChecked & Opening & WaitStep)
	/** Nothing has changed. Each reason says what to do. */
	| ({ is: 'refused'; file: string; reasons: string[] } & NotChecked);

export async function handOver(asked: RoundToHandOver, windows: Windows, outside: Outside, check: CheckDiagrams): Promise<HandedOver> {
	const minutes = asked.minutesAfter === undefined ? undefined : checkedMinutes('minutesAfter', asked.minutesAfter);
	const { path, dialogue } = await runningMemory(asked.file, outside);
	const { file } = dialogue;
	for (;;) {
		const found = await readQuestions(file, outside.pause);
		if (!found) throw new Refusal('The question file does not exist. If you have written it already, the user has deleted it: call "place".');
		const text = found.toString('utf8');
		const asRound = roundToCheck(dialogue, factsOf(text));
		const alone = reasonAlone(text, asRound);
		if (alone) return { is: 'refused', file, reasons: [alone] };
		const checked = await check(file, text);
		const reasons = [...reasonsAgainst(text, asRound), ...faultLines(checked)];
		const notChecked: NotChecked = checked.notChecked.length > 0 ? { notChecked: notCheckedLines(checked) } : {};
		if (reasons.length > 0) return { is: 'refused', file, reasons, ...notChecked };
		const written = writeStateLine(file, found, WAITING_FOR_YOU);
		// Somebody has saved the file meanwhile, and this can be the answer of the user.
		if (!written) continue;
		const handed = { ...withNeeds(handedOver(dialogue, written.toString('utf8'), outside.now()), minutes), ...calledBy(outside) };
		// Before the page opens, so that the round counts whatever the window does.
		await saveMemory({ path, dialogue: handed }, outside);
		return { file, round: handed.round!.number, ...notChecked, ...(await windows.open(file)), ...waitStep(path, outside) };
	}
}
