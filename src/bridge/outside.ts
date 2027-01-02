/** What the bridge needs from the computer, so that a test can give it folders and a clock of its own. */
import { join } from 'path';
import type { Harness, NewEntries } from '../harness';

export interface Outside {
	environment: NodeJS.ProcessEnv;
	/** The home folder of the user. */
	home: string;
	/** The path of the script that runs as the bridge. */
	program: string;
	/** The time in milliseconds. */
	now(): number;
	pause(milliseconds: number): Promise<void>;
	/** Who calls the tool. Missing if it is not known. */
	harness?: Harness;
}

/** What a memory or a record gets when a tool has written it. Without a known harness, the entry from before stays. */
export const calledBy = ({ harness, now }: Outside): Pick<NewEntries, 'harness'> => (harness ? { harness: { ...harness, told: now() } } : {});

/** Why the bridge does nothing. The text is for Claude, and says what to do instead. It never goes into a log. */
export class Refusal extends Error {}

/**
 * The full error, for Claude and the user. The text of an error of the system says all: its code, what was tried and the
 * path. A mistake of the program is found only with the places in the code. Never put the text of a document into an error.
 */
export function fullError(error: unknown): string {
	if (!(error instanceof Error)) return String(error);
	return 'syscall' in error ? error.message : (error.stack ?? error.message);
}

/** The folder of the bridge. `GRASPMARK_HOME` names another one, for a test or a manual check. */
export function bridgeFolder({ environment, home }: Pick<Outside, 'environment' | 'home'>): string {
	return environment.GRASPMARK_HOME || join(home, '.graspmark');
}

export const pause = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

/** So long the bridge tries again when Windows refuses something, because another program has the file open. */
const TRY_MS = 2000;
const STEP_MS = 50;

/** Whether the system refuses it, for example because another program has the file open. */
export const isRefused = (error: unknown) => ['EPERM', 'EACCES', 'EBUSY'].includes((error as NodeJS.ErrnoException).code!);

/** Tries again while the system refuses it. `giveUp` makes the error of the end from the one of the system. */
export async function withPatience<T>(work: () => Promise<T>, giveUp = (error: unknown) => error): Promise<T> {
	const end = Date.now() + TRY_MS;
	for (;;) {
		try {
			return await work();
		} catch (error) {
			if (!isRefused(error)) throw error;
			if (Date.now() >= end) throw giveUp(error);
			await pause(STEP_MS);
		}
	}
}

/** What `read` gives, or nothing when there is no such file. */
export async function ifThere<T>(read: Promise<T>): Promise<T | undefined> {
	try {
		return await read;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
}
