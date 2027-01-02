/** Files that another program must never find half written, and the versions that they name. Knows no VS Code. */
import { randomUUID } from 'crypto';
import { promises } from 'fs';
import { dirname, join } from 'path';
import { withPatience } from './bridge/outside';

/** Leaves the error of the writing as the one that is told. */
export const removeAside = (temporary: string) => promises.unlink(temporary).catch(() => undefined);

/** Writes the text beside its place, under a name of its own, and gives this path. */
export async function writeAside(path: string, text: string, mode?: number): Promise<string> {
	const temporary = join(dirname(path), `new-${randomUUID()}`);
	try {
		await promises.writeFile(temporary, text, { flag: 'wx', mode });
	} catch (error) {
		await removeAside(temporary);
		throw error;
	}
	return temporary;
}

/**
 * Writes the text under a name of its own and then renames the file, so nobody finds a half one. The last look at
 * `isWanted` comes just before the renaming, because another window can have been faster. Tells whether it has written.
 * `mode` says who may read the file, as in Node.
 */
export async function replaceWhole(
	path: string,
	text: string,
	isWanted: () => Promise<boolean> = async () => true,
	mode?: number,
): Promise<boolean> {
	const temporary = await writeAside(path, text, mode);
	try {
		return await withPatience(async () => {
			if (!(await isWanted())) return false;
			await promises.rename(temporary, path);
			return true;
		});
	} finally {
		// After the renaming there is none.
		await removeAside(temporary);
	}
}

const numbersOf = (version: string | undefined) => /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '')?.slice(1).map(Number);

/** Whether the first version is newer. Not if one of them cannot be read. */
export function isNewer(one: string | undefined, other: string | undefined): boolean {
	const [first, second] = [numbersOf(one), numbersOf(other)];
	if (!first || !second) return false;
	const at = first.findIndex((number, place) => number !== second[place]);
	return at >= 0 && first[at]! > second[at]!;
}
