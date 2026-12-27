/** Carries out "Send" and "Save" of a view. Knows no VS Code. */
import { withDoneBoxTicked } from './doneBox';
import type { HostChangeResult, KnownByPage } from './documentSync';
import type { SendEnd } from './messages';

export interface SentView {
	/** Changes the text when the page knows all of it; runs after the edits that wait now. */
	changeText(known: KnownByPage, change: (text: string) => string | undefined): Promise<HostChangeResult>;
	/** Resolves when the edits that wait now are over. */
	whenWritten(): Promise<void>;
}

/** The save may fail: the save state tells, and VS Code says why. */
async function trySave(save: () => Promise<void>): Promise<void> {
	try {
		await save();
	} catch {
		// For example, the document was closed in the meantime.
	}
}

export interface SentFile {
	/** Brings newer text of the file into the document. Returns whether there was some, so that the user reads it first. */
	hasNewText(): Promise<boolean>;
	/** Counts how often that happened, also before a save. */
	readonly joinCount: number;
}

export async function sendDocument(
	view: SentView,
	known: KnownByPage,
	file: SentFile,
	save: () => Promise<void>,
): Promise<SendEnd> {
	if (await file.hasNewText()) return 'changed';
	const { joinCount } = file;
	const result = await view.changeText(known, withDoneBoxTicked);
	if (result !== 'written') return result;
	await trySave(save);
	// New text has emptied the box again.
	return joinCount === file.joinCount ? 'done' : 'changed';
}

export async function saveDocument(view: SentView, file: SentFile, save: () => Promise<void>): Promise<void> {
	await view.whenWritten();
	if (!(await file.hasNewText())) await trySave(save);
}
