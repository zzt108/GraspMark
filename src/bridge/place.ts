/** Finds the question file of a piece of work, and the round that comes next in it. */
import { promises } from 'fs';
import { keyOf } from '../questionPlaces';
import { headingBeginning } from '../questionRound';
import { waitStep, type WaitStep } from './command';
import {
	type Dialogue,
	dialoguesOfWork,
	factsOf,
	type Look,
	lookAt,
	nextNumber,
	roundIn,
	takenOver,
	type TextFacts,
} from './dialogue';
import { type Memory, projectMemory, type Snapshot } from './memory';
import { calledBy, ifThere, type Outside, Refusal } from './outside';
import { Project } from './project';
import { readQuestions } from './questionFile';

export interface Asked {
	/** A folder of the project, also one of a linked working tree. */
	folder: string;
	/** The name of the piece of work. */
	work: string;
	/** The number of its pull request, once it exists. */
	pr?: number;
	/** Claude says that this is another piece of work than those that run. */
	isNew?: boolean;
	/** For example `{work}, round {n}`. */
	headingPattern: string;
}

/** Why a new dialogue does not get a file. */
export interface TakenFile {
	file: string;
	/**
	 * `remark`: the user has written into the closing page. `unknown`: it does not come from the bridge, and somebody
	 * can still need it.
	 */
	by: 'dialogue' | 'tracked by Git' | 'remark' | 'unknown';
	work?: string;
	pr?: number;
	/** The time of the last change of the file. */
	changed?: number;
}

export interface RunningDialogue {
	file: string;
	work: string;
	pr?: number;
	round: number;
}

export type Placed =
	/** Claude can write this round. `heading` is how its heading has to begin. */
	| { is: 'free'; file: string; round: number; heading: string; lower: TakenFile[] }
	/** The last round is not over. `next` is the tool that Claude needs now, or how it waits. */
	| ({ is: 'waiting' | 'answered' | 'paused'; file: string; round: number } & ({ next: 'hand_over' | 'take' } | WaitStep))
	/** Other dialogues run, and none has this name. No file was taken. */
	| { is: 'unknown'; running: RunningDialogue[] };

/** What a question file holds, and when it was changed. */
interface FileNow {
	facts: TextFacts;
	hasWaitingSign: boolean;
	changed: number;
}

interface Seen extends Memory {
	now?: FileNow;
	look: Look;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** `isExpected`: a dialogue runs in this file. */
async function readNow(file: string, outside: Outside, isExpected = false): Promise<FileNow | undefined> {
	const text = (await readQuestions(file, outside.pause, isExpected))?.toString('utf8');
	if (text === undefined) return undefined;
	const is = await ifThere(promises.stat(file));
	return {
		facts: factsOf(text),
		hasWaitingSign: /^\uFEFF?> ⏳/.test(text),
		// Another program replaces it just now.
		changed: is?.mtimeMs ?? outside.now(),
	};
}

/** Who has a file, and what is in it. Without `taken`, a new dialogue can have it. */
async function lookAtFile(
	file: string,
	project: Project,
	seen: Seen[],
	outside: Outside,
): Promise<{ taken?: TakenFile; now?: FileNow }> {
	const last = seen.find(({ dialogue }) => keyOf(dialogue.file) === keyOf(file));
	const now = last ? last.now : await readNow(file, outside);
	const by = (reason: TakenFile['by']) => ({ taken: { file, by: reason, changed: now?.changed } });
	if (last && last.look !== 'over') {
		const { work, pr, changed } = last.dialogue;
		return { taken: { file, by: 'dialogue', work, pr, changed: now?.changed ?? changed } };
	}
	if (await project.isTracked(file)) return by('tracked by Git');
	if (!now) return {};
	const known = last?.dialogue.known;
	if (known?.checksum === now.facts.checksum) return { now };
	// With a done box it is a round that did not come through the bridge.
	if (known && now.facts.box === 'none') return by('remark');
	const isNeeded = now.facts.box === 'empty' || now.hasWaitingSign || outside.now() - now.changed < DAY_MS;
	return isNeeded ? by('unknown') : { now };
}

/** A dialogue with the free file that has the lowest number. It is not in the memory yet. */
async function newDialogue({ work, pr }: Asked, project: Project, seen: Seen[], all: Dialogue[], outside: Outside): Promise<Dialogue> {
	const time = outside.now();
	const before = takenOver(all, { work, pr }) ?? { started: time };
	for (let number = 1; ; number++) {
		const file = project.fileOf(number);
		const { taken, now } = await lookAtFile(file, project, seen, outside);
		if (!taken) return { file, work, pr, state: 'new', known: now?.facts, earlier: [], ...before, changed: time };
	}
}

async function takenBelow(file: string, project: Project, seen: Seen[], outside: Outside): Promise<TakenFile[]> {
	const below = await Promise.all(project.filesBelow(file).map((one) => lookAtFile(one, project, seen, outside)));
	return below.flatMap(({ taken }) => (taken ? [taken] : []));
}

function runningDialogue({ dialogue, now }: Seen): RunningDialogue {
	const { file, work, pr, next } = dialogue;
	return { file, work, pr, round: (next ?? roundIn(dialogue, now?.facts))!.number };
}

function notOver({ path, dialogue, now, look }: Seen, outside: Outside): Placed {
	const { file } = dialogue;
	const round = roundIn(dialogue, now?.facts)!.number;
	if (look === 'answered') return { is: 'answered', file, round, next: 'take' };
	if (look === 'written') return { is: 'waiting', file, round, next: 'hand_over' };
	const isPaused = look === 'paused';
	return { is: isPaused ? 'paused' : 'waiting', file, round, ...waitStep(path, outside, isPaused) };
}

const isLine = (text: string) => text.trim() !== '' && !/[\r\n]/.test(text.trim());

export function nameOfAskedWork(work: string): string {
	if (!isLine(work)) throw new Refusal('"work" has to be the name of the piece of work, in one line.');
	return work.trim();
}

function checked({ work, headingPattern, ...asked }: Asked): Asked {
	const name = nameOfAskedWork(work);
	if (!isLine(headingPattern) || !headingPattern.includes('{work}') || !headingPattern.includes('{n}')) {
		throw new Refusal('"headingPattern" has to be one line with {work} and {n}, for example "{work}, round {n}".');
	}
	return { ...asked, work: name, headingPattern: headingPattern.trim() };
}

/** Nothing when another bridge was faster. Then everything has to be looked at again. */
async function tryPlace(
	asked: Asked,
	project: Project,
	memory: ReturnType<typeof projectMemory>,
	{ all, last, begin }: Snapshot,
	outside: Outside,
): Promise<Placed | undefined> {
	const time = outside.now();
	const seen = await Promise.all(
		last.map(async (one): Promise<Seen> => {
			const now = await readNow(one.dialogue.file, outside, one.dialogue.state !== 'finished');
			return { ...one, now, look: lookAt(one.dialogue, now?.facts, time) };
		}),
	);
	const running = seen.filter(({ look }) => look !== 'over');
	const { work, pr, isNew, headingPattern } = asked;
	const [found] = dialoguesOfWork(running, { names: [work], pr });
	if (!found && running.length > 0 && !isNew) return { is: 'unknown', running: running.map(runningDialogue) };

	if (found && found.look !== 'due') {
		// The number counts from the next round on, but the pull request belongs to the dialogue from now on.
		const isOpened = pr !== undefined && found.dialogue.pr === undefined;
		if (isOpened) await memory.save({ path: found.path, dialogue: { ...found.dialogue, pr } });
		return notOver(found, outside);
	}

	const dialogue = found?.dialogue ?? (await newDialogue(asked, project, seen, all, outside));
	const { file } = dialogue;
	const named = { work: dialogue.work, pr: pr ?? dialogue.pr };
	const number = nextNumber(all, named);
	const heading = headingBeginning(headingPattern, named, number);
	const next = { number, pr: named.pr, beginning: heading, given: time };
	const given: Dialogue = { ...dialogue, ...named, ...calledBy(outside), project: project.main, next };
	await project.keepOutOfGit(file);
	if (found) await memory.save({ path: found.path, dialogue: given });
	else if (!(await begin(given))) return undefined;
	return { is: 'free', file, round: number, heading, lower: await takenBelow(file, project, seen, outside) };
}

export async function place(asked: Asked, outside: Outside): Promise<Placed> {
	const wanted = checked(asked);
	const project = await Project.of(asked.folder, outside);
	const memory = projectMemory(project.main, outside);
	for (;;) {
		const placed = await tryPlace(wanted, project, memory, await memory.read(), outside);
		if (placed) return placed;
	}
}
