/** What a voice says when a question file has new questions, or when its work is finished. Knows no VS Code. */
import { win32 } from 'path';
import { questionName } from './questionNumber';

/** A longer name would hold up the user, and the end of a name says little. */
const LONGEST_NAME = 60;

/** The name of the project and the number of the file: "GraspMark 2" for `GraspMark-dialogue-2.md`. */
export function spokenName(file: string): string {
	const question = questionName(win32.basename(file));
	// A voice would read these signs aloud, or run the words together.
	const words = (question?.before ?? '').replace(/[-_.\s]+/g, ' ').trim();
	return `${[...words].slice(0, LONGEST_NAME).join('').trim()} ${question?.number ?? '1'}`.trim();
}

/** `new`: questions wait in the file. `finished`: the work is done. */
export type News = 'new' | 'finished';

/** Must differ from a question, so that the user does not come for nothing. A first file needs no number here. */
const spokenEnd = (file: string) => `${spokenName(file).replace(/ 1$/, '')} finished`;

/** The text after the sound of the signal; nothing when the user wants only the sound. Any other value counts as `spoken`. */
export function spokenSignal(setting: unknown, file: string, news: News = 'new'): string {
	if (setting === 'soundFile') return '';
	return news === 'new' ? spokenName(file) : spokenEnd(file);
}
