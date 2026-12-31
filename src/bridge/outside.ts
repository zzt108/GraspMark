/** What the bridge needs from the computer, so that a test can give it folders and a clock of its own. */
import { join } from 'path';

export interface Outside {
	environment: NodeJS.ProcessEnv;
	/** The home folder of the user. */
	home: string;
	/** The path of the script that runs as the bridge. */
	program: string;
	/** The time in milliseconds. */
	now(): number;
	pause(milliseconds: number): Promise<void>;
}

/** Why the bridge does nothing. The text is for Claude, and says what to do instead. It never goes into a log. */
export class Refusal extends Error {}

/** What may be said of an error of the system. Its text can hold a path, and its code says enough. */
export function codeOf(error: unknown): string {
	const code = (error as { code?: unknown } | undefined)?.code;
	return typeof code === 'string' && /^[A-Z][A-Z0-9_]*$/.test(code) ? code : 'unknown';
}

/** The folder of the bridge. `GRASPMARK_HOME` names another one, for a test or a manual check. */
export function bridgeFolder({ environment, home }: Pick<Outside, 'environment' | 'home'>): string {
	return environment.GRASPMARK_HOME || join(home, '.graspmark');
}

export const pause = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

/** So long the bridge tries again when Windows refuses something, because another program has the file open. */
const TRY_MS = 2000;
const STEP_MS = 50;

const REFUSED = ['EPERM', 'EACCES', 'EBUSY'];

/** Tries again while the system refuses it. `giveUp` makes the error of the end from the one of the system. */
export async function withPatience<T>(work: () => Promise<T>, giveUp = (error: unknown) => error): Promise<T> {
	const end = Date.now() + TRY_MS;
	for (;;) {
		try {
			return await work();
		} catch (error) {
			if (!REFUSED.includes((error as NodeJS.ErrnoException).code!)) throw error;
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
