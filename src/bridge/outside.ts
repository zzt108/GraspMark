/** What the bridge needs from the computer, so that a test can give it folders and a clock of its own. */
import { join } from 'path';

export interface Outside {
	environment: NodeJS.ProcessEnv;
	/** The home folder of the user. */
	home: string;
	/** The time in milliseconds. */
	now(): number;
}

/** Why the bridge does nothing. The text is for Claude, and says what to do instead. It never goes into a log. */
export class Refusal extends Error {}

/** The folder of the bridge. `GRASPMARK_HOME` names another one, for a test or a manual check. */
export function bridgeFolder({ environment, home }: Outside): string {
	return environment.GRASPMARK_HOME || join(home, '.graspmark');
}

export const pause = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

/** What `read` gives, or nothing when there is no such file. */
export async function ifThere<T>(read: Promise<T>): Promise<T | undefined> {
	try {
		return await read;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
}
