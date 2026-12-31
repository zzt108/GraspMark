/**
 * The memory of the dialogues of one project, in the folder `rounds` of the bridge: a small file for each dialogue. Its
 * name tells the project, the question file, and which dialogue of this file it is. The newest one counts. The older
 * ones stay, because the rounds go on counting when a finished work asks again.
 */
import { createHash, randomUUID } from 'crypto';
import { promises } from 'fs';
import { join } from 'path';
import { keyOf } from '../questionPlaces';
import { type Dialogue, FORM } from './dialogue';
import { bridgeFolder, ifThere, type Outside, pause, Refusal } from './outside';

/** So long the bridge tries again when Windows refuses to read or to rename, because another program has the file open. */
const TRY_MS = 2000;
/** So long a memory may be half written. Its first text goes directly into the file. */
const HALF_MS = 250;
const STEP_MS = 50;

const REFUSED = ['EPERM', 'EACCES', 'EBUSY'];

/** The name consists of harmless signs, because it becomes a part of a command. */
const hashOf = (path: string) => createHash('sha256').update(keyOf(path)).digest('hex').slice(0, 16);

export interface Memory {
	/** The path of the memory. */
	path: string;
	dialogue: Dialogue;
}

/** Tries again while the system refuses it. */
async function withPatience<T>(work: () => Promise<T>): Promise<T> {
	const end = Date.now() + TRY_MS;
	for (;;) {
		try {
			return await work();
		} catch (error) {
			if (!REFUSED.includes((error as NodeJS.ErrnoException).code!)) throw error;
			if (Date.now() >= end) {
				throw new Refusal('Another program holds the memory of the bridge. Call the tool again.');
			}
			await pause(STEP_MS);
		}
	}
}

function parsed(text: string): { form?: unknown } | undefined {
	try {
		const value: unknown = JSON.parse(text);
		return typeof value === 'object' && value !== null ? value : undefined;
	} catch {
		return undefined;
	}
}

/** The dialogue in a memory; nothing when the memory is damaged, for example by a computer that was switched off. */
export async function readMemory(path: string): Promise<Dialogue | undefined> {
	const end = Date.now() + HALF_MS;
	for (;;) {
		const { form, ...dialogue } = parsed(await withPatience(() => promises.readFile(path, 'utf8'))) ?? {};
		if (form === FORM) return dialogue as Dialogue;
		if (form !== undefined) {
			throw new Refusal('A newer bridge has written the memory of this project. Start a new Claude session.');
		}
		if (Date.now() >= end) return undefined;
		await pause(STEP_MS);
	}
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
	const folder = join(bridgeFolder(outside), 'rounds');
	const beginningFor = (file: string) => `${hashOf(project)}-${hashOf(file)}-`;
	const textOf = (dialogue: Dialogue) => JSON.stringify({ form: FORM, ...dialogue, changed: outside.now() }, null, '\t');

	/** Only one bridge can create the file, and that decides who gets the question file. */
	async function create(name: string, dialogue: Dialogue): Promise<boolean> {
		await promises.mkdir(folder, { recursive: true, mode: 0o700 });
		try {
			await promises.writeFile(join(folder, name), textOf(dialogue), { flag: 'wx' });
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
				const [, beginning, digits] = /^([0-9a-f]+-[0-9a-f]+-)(\d+)$/.exec(name) ?? [];
				if (!beginning?.startsWith(`${hashOf(project)}-`)) continue;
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

		/** Writes a memory that is there. Who reads it at this moment gets the old text or the new one, both whole. */
		async save({ path, dialogue }: Memory): Promise<void> {
			const temporary = join(folder, `new-${randomUUID()}`);
			await promises.writeFile(temporary, textOf(dialogue));
			try {
				await withPatience(() => promises.rename(temporary, path));
			} catch (error) {
				await promises.unlink(temporary).catch(() => undefined);
				throw error;
			}
		},
	};
}
