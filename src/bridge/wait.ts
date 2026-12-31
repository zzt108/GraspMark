/**
 * The command `wait`: a program of its own, which Claude starts in the background, and which ends when Claude has to
 * act. It reads the question file and the memory of the dialogue once a second, and writes neither of them.
 */
import { randomUUID } from 'crypto';
import { promises } from 'fs';
import { AFTER_PAUSE, waitStep } from './command';
import { type Dialogue, factsOf, type Glance, glanceAt, type Round, type TextFacts } from './dialogue';
import { glanceAtMemory } from './memory';
import { type Outside, Refusal } from './outside';

const LOOK_MS = 1000;
/** So many looks a memory may be impossible to read before the command has ever read it. */
const PATIENCE = 10;

/** How the waiting ends. Any other end is no answer. */
export interface WaitEnd {
	is: 'answered' | 'paused' | 'replaced' | 'finished';
	/** The next step of Claude, in one line. */
	says: string;
}

/** So many looks in a row have to give the same before it counts. The looks are counted, because a computer can sleep. */
const LOOKS: Record<Exclude<Glance, 'waiting'>, number> = {
	answered: 1,
	// A program can empty the file for a moment while it saves.
	paused: 2,
	// 10 seconds, so that Claude can hand over what it has just written.
	otherRound: 11,
};

/** The newest command counts: each one writes a sign of its own into the same small file. */
async function beginWaiting(memory: string): Promise<() => Promise<boolean>> {
	const file = `${memory}-wait`;
	const own = randomUUID();
	await promises.writeFile(file, own);
	return async () => {
		const newest = await promises.readFile(file, 'utf8').catch(() => own);
		// While another command writes its sign, the file can be empty.
		return newest.length !== own.length || newest === own;
	};
}

/** Nothing when the file cannot be read, which can be so for a moment. */
async function factsNow(file: string): Promise<TextFacts | undefined> {
	const text = await promises.readFile(file, 'utf8').catch(() => undefined);
	return text === undefined ? undefined : factsOf(text);
}

function endOf(glance: Exclude<Glance, 'waiting'>, memory: string, { file }: Dialogue, outside: Outside): WaitEnd {
	if (glance === 'answered') return { is: 'answered', says: `The user has sent the answers. Call the tool "take" for "${file}" now.` };
	if (glance === 'otherRound') {
		return { is: 'replaced', says: `"${file}" holds other questions, and they were not handed over. Call the tool "place" to learn what comes next.` };
	}
	const step = waitStep(memory, outside, true);
	const how = step.next === 'wait' ? `start this command in the background: ${step.command}` : 'ask in the chat for the answer.';
	return { is: 'paused', says: `The user changes the answers in "${file}". Stop the work with them, tell the user that you wait for the next "Send", and ${how}` };
}

/** What the memory alone says: another bridge has finished the work, or has handed over a new round. */
function endInMemory({ state, round }: Dialogue, first: Round): WaitEnd | undefined {
	if (state === 'finished') return { is: 'finished', says: 'The work is finished. Do nothing.' };
	if (round && round.number === first.number && round.pr === first.pr) return undefined;
	return { is: 'replaced', says: 'A newer round was handed over, and it has a command of its own. Do nothing.' };
}

/** `memory` is the path of the memory. It names the question file. */
export async function waitForUser(memory: string, isAfterPause: boolean, outside: Outside): Promise<WaitEnd> {
	const isNewest = await beginWaiting(memory);
	let dialogue: Dialogue | undefined;
	let first: Round | undefined;
	let before: Glance = 'waiting';
	let stays = 0;

	async function look(): Promise<WaitEnd | undefined> {
		// While the memory cannot be read, the last one holds.
		dialogue = (await glanceAtMemory(memory)) ?? dialogue;
		if (!dialogue) return undefined;
		first ??= dialogue.round;
		if (!first && dialogue.state !== 'finished') {
			throw new Refusal('The round was not handed over. Call the tool "hand_over", and then start the command that it names.');
		}
		const end = endInMemory(dialogue, first!);
		if (end) return end;
		const glance = glanceAt(dialogue, await factsNow(dialogue.file), isAfterPause);
		stays = glance === before ? stays + 1 : 1;
		before = glance;
		return glance !== 'waiting' && stays >= LOOKS[glance] ? endOf(glance, memory, dialogue, outside) : undefined;
	}

	for (let looks = 1; ; looks++) {
		const end = await look();
		// Asked last, so that only one of two commands says "answered".
		if (!(await isNewest())) return { is: 'replaced', says: 'A newer command waits for the same file. Do nothing.' };
		if (end) return end;
		if (!dialogue && looks === PATIENCE) throw new Refusal('The memory of this dialogue cannot be read. Call the tool "place".');
		await outside.pause(LOOK_MS);
	}
}

/** Runs the command with its arguments, and gives its line and its code. */
export async function runWait(args: string[], outside: Outside): Promise<{ line: string; code: number }> {
	const paths = args.filter((arg) => arg !== AFTER_PAUSE);
	try {
		if (paths.length !== 1) throw new Refusal('"wait" needs the path of one memory, as an answer of the bridge names it.');
		const { is, says } = await waitForUser(paths[0]!, args.includes(AFTER_PAUSE), outside);
		return { line: `${is}: ${says}`, code: 0 };
	} catch (error) {
		// The text of a system error can hold a path, and its code says enough.
		const why = error instanceof Refusal ? error.message : `The command has failed: ${(error as NodeJS.ErrnoException).code ?? 'unknown'}.`;
		return { line: `This is no answer of the user. ${why}`, code: 1 };
	}
}
