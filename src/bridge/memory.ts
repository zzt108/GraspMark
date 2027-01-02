/**
 * The memory of the dialogues of one project, in the folder `rounds` of the bridge: a small file for each dialogue. Its
 * name tells the project, the question file, and which dialogue of this file it is. The newest one counts. The older
 * ones stay, because the rounds go on counting when a finished work asks again.
 */
import { createHash, randomUUID } from 'crypto';
import { promises } from 'fs';
import { dirname, join } from 'path';
import { withoutWrongEntries } from '../harness';
import { keyOf } from '../questionPlaces';
import { type Dialogue, FORM } from './dialogue';
import { bridgeFolder, ifThere, type Outside, pause, Refusal, withPatience } from './outside';

/** The folder of the memories, inside the one of the bridge. */
export const ROUNDS_FOLDER = 'rounds';

/** So long a memory may be half written. Its first text goes directly into the file. */
const HALF_MS = 250;
const STEP_MS = 50;

/** The name consists of harmless signs, because it becomes a part of a command. */
export const hashOfPath = (path: string) => createHash('sha256').update(keyOf(path)).digest('hex').slice(0, 16);

export interface Memory {
	/** The path of the memory. */
	path: string;
	dialogue: Dialogue;
}

export const patiently = <T>(work: () => Promise<T>) =>
	withPatience(work, () => new Refusal('Another program holds the memory of the bridge. Call the tool again.'));

function parsed(text: string): { form?: unknown } | undefined {
	try {
		const value: unknown = JSON.parse(text);
		return typeof value === 'object' && value !== null ? value : undefined;
	} catch {
		return undefined;
	}
}

/** The dialogue in the text of a memory; nothing when the text is not whole. It throws a `Refusal` for a newer form. */
export function dialogueIn(text: string): Dialogue | undefined {
	const { form, ...dialogue } = parsed(text) ?? {};
	if (form === FORM) return withoutWrongEntries(dialogue as Dialogue);
	if (form === undefined) return undefined;
	throw new Refusal('A newer bridge has written the memory of this project. Start a new Claude session.');
}

/** The dialogue in a memory; nothing when the memory is damaged, for example by a computer that was switched off. */
export async function readMemory(path: string): Promise<Dialogue | undefined> {
	const end = Date.now() + HALF_MS;
	for (;;) {
		const dialogue = dialogueIn(await patiently(() => promises.readFile(path, 'utf8')));
		if (dialogue || Date.now() >= end) return dialogue;
		await pause(STEP_MS);
	}
}

/** The same with a single look; nothing also when the memory cannot be read now. */
export async function glanceAtMemory(path: string): Promise<Dialogue | undefined> {
	return dialogueIn(await promises.readFile(path, 'utf8').catch(() => ''));
}

const textOf = (dialogue: Dialogue, outside: Outside) =>
	JSON.stringify({ form: FORM, ...dialogue, changed: outside.now() }, null, '\t');

/** Writes a whole file. Who reads it at this moment gets the old text or the new one, both whole. */
export async function replaceMemory(path: string, text: string): Promise<void> {
	const temporary = join(dirname(path), `new-${randomUUID()}`);
	await promises.writeFile(temporary, text);
	try {
		await patiently(() => promises.rename(temporary, path));
	} catch (error) {
		await promises.unlink(temporary).catch(() => undefined);
		throw error;
	}
}

/** Writes a memory that is there. */
export const saveMemory = ({ path, dialogue }: Memory, outside: Outside) => replaceMemory(path, textOf(dialogue, outside));

/** The names of the memories: which project, which question file, and which dialogue of this file. */
export const MEMORY_NAME = /^([0-9a-f]+)-([0-9a-f]+)-(\d+)$/;

/** The last dialogue of a question file, whatever its project is; nothing when the bridge does not know the file. */
export async function memoryOfFile(file: string, outside: Outside): Promise<Memory | undefined> {
	const folder = join(bridgeFolder(outside), ROUNDS_FOLDER);
	const names = (await ifThere(promises.readdir(folder))) ?? [];
	const numberOf = (name: string) => Number(MEMORY_NAME.exec(name)![3]);
	const [last] = names.filter((name) => MEMORY_NAME.exec(name)?.[2] === hashOfPath(file)).sort((a, b) => numberOf(b) - numberOf(a));
	if (last === undefined) return undefined;
	const path = join(folder, last);
	const dialogue = await readMemory(path);
	return dialogue && { path, dialogue };
}

/** The memory of a question file whose work goes on. */
export async function runningMemory(file: string, outside: Outside): Promise<Memory> {
	const memory = await memoryOfFile(file, outside);
	if (!memory) throw new Refusal('The bridge does not know this file. Call "place" first.');
	if (memory.dialogue.state === 'finished') throw new Refusal('The work of this file is finished. Call "place" for a new round.');
	return memory;
}

/** One look at the memory of a project. */
export interface Snapshot {
	/** Also the finished ones. */
	all: Dialogue[];
	/** The last dialogue of each file. */
	last: Memory[];
	/** Begins a new dialogue. It gives `false` when another bridge has begun one with this file since the look. */
	begin(dialogue: Dialogue): Promise<boolean>;
}

export function projectMemory(project: string, outside: Outside) {
	const folder = join(bridgeFolder(outside), ROUNDS_FOLDER);
	const beginningFor = (file: string) => `${hashOfPath(project)}-${hashOfPath(file)}-`;

	/** Only one bridge can create the file, and that decides who gets the question file. */
	async function create(name: string, dialogue: Dialogue): Promise<boolean> {
		await promises.mkdir(folder, { recursive: true, mode: 0o700 });
		try {
			await promises.writeFile(join(folder, name), textOf(dialogue, outside), { flag: 'wx' });
			return true;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
			throw error;
		}
	}

	return {
		async read(): Promise<Snapshot> {
			/** By the beginning of the name, which stands for the question file. */
			const last = new Map<string, { number: number; path: string; dialogue?: Dialogue }>();
			const all: Dialogue[] = [];
			for (const name of (await ifThere(promises.readdir(folder))) ?? []) {
				const [, ofProject, ofFile, digits] = MEMORY_NAME.exec(name) ?? [];
				if (ofProject !== hashOfPath(project)) continue;
				const beginning = `${ofProject}-${ofFile}-`;
				const path = join(folder, name);
				const dialogue = await readMemory(path);
				if (dialogue) all.push(dialogue);
				const number = Number(digits);
				if (number > (last.get(beginning)?.number ?? 0)) last.set(beginning, { number, path, dialogue });
			}
			return {
				all,
				last: [...last.values()].flatMap(({ path, dialogue }) => (dialogue ? [{ path, dialogue }] : [])),
				begin(dialogue) {
					const beginning = beginningFor(dialogue.file);
					// Counted from this look. A number from a new look would hide what another bridge has begun meanwhile.
					return create(`${beginning}${(last.get(beginning)?.number ?? 0) + 1}`, dialogue);
				},
			};
		},

		save: (memory: Memory) => saveMemory(memory, outside),
	};
}
