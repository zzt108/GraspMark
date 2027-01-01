/** Ends the work of a question file: a short page that says how it ended takes the place of the questions. */
import { basename } from 'path';
import { findDoneBox } from '../doneBox';
import { withPlainLineEnds } from '../headings';
import { nameOfWork } from '../questionRound';
import { stateLine } from '../stateLine';
import { waitStep, type WaitStep } from './command';
import { type Dialogue, factsOf, finished, lookAtEnd } from './dialogue';
import { MEMORY_NAME, memoryOfFile, saveMemory } from './memory';
import { type Outside, Refusal } from './outside';
import { readQuestions, replaceText } from './questionFile';
import type { Windows } from './windows';
import { projectWorks } from './works';

const FINISHED = stateLine('✅', 'FINISHED.')!;

/** So long the bridge waits for the user to save what a window holds. */
const UNSAVED_MS = 5000;
const STEP_MS = 500;

export interface Ending {
	/** The path of the question file. */
	file: string;
	/** How the work ended, in the language of the user. */
	outcome: string;
	/** What the user still has to decide. */
	stillOpen: string[];
}

export type Finished =
	/** `sound`: whether a window was there to play it. */
	| { is: 'finished'; file: string; sound: 'asked' | 'no window' }
	/** The user changes the answers, and has not sent them. */
	| ({ is: 'paused'; file: string } & WaitStep)
	/** The file holds an answer that Claude has not read. */
	| { is: 'answered'; file: string; next: 'take' }
	/** The file holds a round that the bridge does not know. `place` says what to do. */
	| { is: 'replaced'; file: string; next: 'place' };

function closingPage(dialogue: Dialogue, outcome: string): string {
	return `${FINISHED}\n\n# ${nameOfWork(dialogue)}\n\n${withPlainLineEnds(outcome).trim()}\n`;
}

function check({ outcome, stillOpen }: Ending): void {
	if (stillOpen.length > 0) {
		throw new Refusal(`The work is not finished while the user has to decide something: ${stillOpen.join(', ')}. Ask in a new round: call "place".`);
	}
	if (outcome.trim() === '') throw new Refusal('"outcome" has to say how the work ended, in the language of the user.');
	if (findDoneBox(withPlainLineEnds(outcome))) {
		throw new Refusal('"outcome" has a done box, but nobody reads an answer on this page. Ask in a new round: call "place".');
	}
}

async function dialogueOf(file: string, outside: Outside) {
	const memory = await memoryOfFile(file, outside);
	if (!memory) throw new Refusal('The bridge does not know this file. Call "place" first.');
	if (memory.dialogue.state === 'finished') throw new Refusal('The work of this file is finished already.');
	return memory;
}

/** Nothing when the file has to be looked at again. */
async function tryFinish(asked: Ending, windows: Windows, isLate: boolean, outside: Outside): Promise<Finished | undefined> {
	const { path, dialogue } = await dialogueOf(asked.file, outside);
	const { file } = dialogue;
	const found = await readQuestions(file, outside.pause);
	if (!found) throw new Refusal('The question file does not exist. If the user has deleted it, its place is free. To end the work, call "progress" with its name and with "done" set to true.');
	const page = Buffer.from(closingPage(dialogue, asked.outcome));
	// It is there already when the bridge could not write its memory the last time.
	if (!found.equals(page)) {
		const facts = factsOf(found.toString('utf8'));
		const look = lookAtEnd(dialogue, facts);
		if (look === 'written') {
			throw new Refusal('No round was handed over that could be finished. If you have written one, call "hand_over", and then "finish" again.');
		}
		if (look === 'replaced') return { is: look, file, next: 'place' };
		if (look === 'answered') return { is: look, file, next: 'take' };
		// While the box is ticked, the file does not show the pause yet, so the command still has to tell it.
		const paused = { is: 'paused' as const, file, ...waitStep(path, outside, facts.box !== 'ticked') };
		if (look === 'paused') return paused;
		// The last question before the writing, because the user can go on typing at any moment.
		if (await windows.hasUnsaved(file)) return isLate ? paused : undefined;
		if (!replaceText(file, found, page)) return undefined;
	}
	// Before the memory, so that the next call deletes the record if this one cannot.
	await projectWorks(MEMORY_NAME.exec(basename(path))![1]!, outside).remove(dialogue);
	// Only now, so that the file is free only when the page is there.
	await saveMemory({ path, dialogue: finished(dialogue, page.toString('utf8')) }, outside);
	return { is: 'finished', file, sound: (await windows.playFinished(file)) ? 'asked' : 'no window' };
}

export async function finish(asked: Ending, windows: Windows, outside: Outside): Promise<Finished> {
	check(asked);
	const end = outside.now() + UNSAVED_MS;
	for (;;) {
		const answer = await tryFinish(asked, windows, outside.now() >= end, outside);
		if (answer) return answer;
		await outside.pause(STEP_MS);
	}
}
