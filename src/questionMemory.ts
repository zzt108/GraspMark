/**
 * The memory of the bells on the disk. Knows no VS Code. The window tests load this file with plain Node, so it has no
 * import of another file of the project, apart from types.
 */
import { createHash } from 'crypto';
import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { BellMemory } from './questionBell';

const hashOf = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 32);

/**
 * One empty file for the last round of each question file. It is made so that it fails if it is there, so only one of
 * several windows adds a round. Its name holds two hashes, so no path and no text is stored.
 */
export function diskMemory(folder: string): BellMemory {
	const fileHash = (file: string) => hashOf(file.toLowerCase());
	const nameOf = (file: string, heading: string) => `${fileHash(file)}-${hashOf(heading)}`;
	return {
		async has(file, heading) {
			try {
				statSync(join(folder, nameOf(file, heading)));
				return true;
			} catch {
				return false;
			}
		},
		async add(file, heading) {
			const name = nameOf(file, heading);
			try {
				mkdirSync(folder, { recursive: true });
			} catch {
				// Also "EEXIST", when a file stands in the place of the folder.
				return 'failed';
			}
			try {
				writeFileSync(join(folder, name), '', { flag: 'wx' });
			} catch (error) {
				return (error as NodeJS.ErrnoException).code === 'EEXIST' ? 'there' : 'failed';
			}
			try {
				// The older rounds of this file, so that a heading may come back later.
				for (const other of readdirSync(folder)) {
					if (other.startsWith(`${fileHash(file)}-`) && other !== name) unlinkSync(join(folder, other));
				}
			} catch {
				// They stay until the next round.
			}
			return 'added';
		},
	};
}
