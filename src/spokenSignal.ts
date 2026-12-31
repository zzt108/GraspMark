/** What a voice says when a question file has new questions. Knows no VS Code. */
import { win32 } from 'path';

/** A longer name would hold up the user, and the end of a name says little. */
const LONGEST_NAME = 60;

/** The name of the project and the number of the file: "GraspMark 2" for `GraspMark-dialogue-2.md`. */
export function spokenName(file: string): string {
	const [, name = '', number = '1'] = /^(.*)-dialogue(?:-(\d+))?\.md$/i.exec(win32.basename(file)) ?? [];
	// A voice would read these signs aloud, or run the words together.
	const words = name.replace(/[-_.\s]+/g, ' ').trim();
	return `${[...words].slice(0, LONGEST_NAME).join('').trim()} ${number}`.trim();
}

/** The text for the signal of a file; nothing when the user wants the sound file. Any other value counts as `spoken`. */
export function spokenSignal(setting: unknown, file: string): string {
	return setting === 'soundFile' ? '' : spokenName(file);
}
