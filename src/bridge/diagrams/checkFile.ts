/**
 * Checks the diagrams of a Markdown file. The engines run in a worker thread: they change global names, write to the
 * console, whose output belongs to the protocol of the bridge, and can run without end.
 */
import { dirname, sep } from 'path';
import { parentPort, Worker, workerData } from 'worker_threads';
import { LIMIT_MS, TOO_LONG } from '../../diagramResult';
import { fileDisk, readInclude } from '../../includeFiles';
import { folderWithGit } from '../git';
import { type CheckerNeeds, CHECKERS, type Fault, type Verdict } from './checkers';
import { type Diagram, findDiagrams } from './findDiagrams';

export interface Limits {
	/** For one diagram. */
	diagramMs: number;
	/** For all diagrams of the file. */
	fileMs: number;
	memoryMb: number;
}

export const LIMITS: Limits = { diagramMs: LIMIT_MS, fileMs: 30_000, memoryMb: 1024 };

/** The bridge that runs now. */
export interface RunningBridge {
	/** The path of its script. The engines are in the same folder. */
	program: string;
	version: string;
}

/** Both lists have the order of the file. The lines are those of the file, counted from 1. */
export interface CheckedDiagrams {
	faults: (Fault & { line: number })[];
	/** The line is the first one of the diagram. The reason is for Claude, and says nothing about the diagram. */
	notChecked: { line: number; reason: string }[];
}

interface Work {
	/** The worker of every later version reads it first. */
	version: string;
	file: string;
	engines: string;
	diagrams: Diagram[];
}

/** The worker of every later version can send it. */
const OTHER_VERSION = 'other version';
type Message = Verdict | typeof OTHER_VERSION;

const UPDATED = 'Graspmark was updated during this session. A new session checks the diagrams again.';
const STOPPED_BEFORE = 'The check stopped at a diagram before this one.';
const TOO_MUCH_MEMORY = 'PlantUML needs too much memory for this diagram.';

/** Checks the diagrams in `text`, the content of `file`. Never rejects: what went wrong is in `notChecked`. */
export async function checkDiagrams(
	file: string,
	text: string,
	{ program, version }: RunningBridge,
	limits = LIMITS
): Promise<CheckedDiagrams> {
	const diagrams = findDiagrams(text, Object.keys(CHECKERS));
	const checked: CheckedDiagrams = { faults: [], notChecked: [] };
	if (diagrams.length === 0) return checked;
	const work: Work = { version, file, engines: dirname(program), diagrams };
	// Nobody reads its output.
	const worker = new Worker(program, {
		workerData: work,
		stdout: true,
		stderr: true,
		resourceLimits: { maxOldGenerationSizeMb: limits.memoryMb },
	});
	return new Promise((resolve) => {
		/** The diagrams that have no verdict yet. The worker is at the first one. */
		const open = [...diagrams];
		const take = (verdict: Verdict) => {
			const { line } = open.shift()!;
			if (verdict.faults) checked.faults.push(...verdict.faults.map((fault) => ({ ...fault, line: line + (fault.line ?? 1) - 1 })));
			else checked.notChecked.push({ line, reason: verdict.notChecked });
		};
		/** Something can still come from the worker afterwards, and then there is nothing open. */
		const end = (reason: string) => {
			clearTimeout(ofDiagram);
			clearTimeout(ofFile);
			while (open.length > 0) take({ notChecked: reason });
			void worker.terminate();
			resolve(checked);
		};
		const endWithFault = (fault: string) => {
			if (open.length > 0) take({ faults: [{ text: fault }] });
			end(STOPPED_BEFORE);
		};
		const startClock = () => setTimeout(() => endWithFault(TOO_LONG.text), limits.diagramMs);
		let ofDiagram = startClock();
		const ofFile = setTimeout(() => end(`The check of the file took longer than ${limits.fileMs / 1000} seconds.`), limits.fileMs);

		worker.on('message', (message: Message) => {
			if (open.length === 0) return;
			if (message === OTHER_VERSION) return end(UPDATED);
			take(message);
			clearTimeout(ofDiagram);
			if (open.length > 0) ofDiagram = startClock();
			else end('');
		});
		worker.on('error', (error: NodeJS.ErrnoException) => {
			if (error.code === 'ERR_WORKER_OUT_OF_MEMORY') endWithFault(TOO_MUCH_MEMORY);
			else end(`The check has made a mistake: ${error}`);
		});
		worker.on('exit', () => end('The check ended without a result.'));
	});
}

/** What the program does when `checkDiagrams` has started it. `version` is its own one. */
export async function checkAsWorker(version: string): Promise<void> {
	const { version: wanted, file, engines, diagrams } = workerData as Work;
	const send = (message: Message) => parentPort!.postMessage(message);
	// An update has replaced the file of the bridge that runs. The two need not understand each other any more.
	if (wanted !== version) return send(OTHER_VERSION);
	const needs: CheckerNeeds = { engines, readInclude: await includesOf(file) };
	for (const { language, source } of diagrams) send(await CHECKERS[language].check(source, needs));
}

const withSlashes = (path: string) => path.split(sep).join('/');

/**
 * Reads what the diagrams of this file include, as the formatted view does. The limit is the working tree that holds the
 * file, which need not be the main one. Without one, it is the folder of the file.
 */
export async function includesOf(file: string): Promise<CheckerNeeds['readInclude']> {
	const own = dirname(file);
	const tree = await folderWithGit(own);
	const folders = { own: withSlashes(own), workspace: tree && withSlashes(tree) };
	return (path, from) => readInclude(fileDisk, folders, path, from);
}
