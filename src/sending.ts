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

export async function sendDocument(view: SentView, known: KnownByPage, save: () => Promise<void>): Promise<SendEnd> {
	const result = await view.changeText(known, withDoneBoxTicked);
	if (result !== 'written') return result;
	await trySave(save);
	return 'done';
}

export async function saveDocument(view: SentView, save: () => Promise<void>): Promise<void> {
	await view.whenWritten();
	await trySave(save);
}
