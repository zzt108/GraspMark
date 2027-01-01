/** The messages between the host and the page. Only types; the page's script names them in comments. */
import type { Shell } from './script';

/** The files that draw diagrams. */
export type EnginePart = 'engine' | 'emoji';

export type MessageFromPage =
	| { type: 'initialized' }
	/**
	 * The whole text. `edit` numbers the edits of one view, starting at 1. `outside` is the number of
	 * the newest outside change that the text knows.
	 */
	| { type: 'webviewChanged'; text: string; edit: number; outside: number }
	/** Tick the done box and save. The numbers are those of the page's last edit and of `webviewChanged`. */
	| { type: 'send'; edit: number; outside: number }
	/** A countdown has begun: the next file that is opened must not replace the tab. */
	| { type: 'keepOpen' }
	/** Save the document as it is. */
	| { type: 'save' }
	/** An answer to a step of a manual check is in the last edit: save it, but never send the answers with it. */
	| { type: 'saveAnswer' }
	/** Join the text of the file with the document, although the text that both started from is not known. */
	| { type: 'merge' }
	/** The gear on the toolbar was clicked. */
	| { type: 'openSettings' }
	/** "Hide toolbar" or "Show toolbar" was clicked. The page waits for `toolbar`, which comes when the setting is written. */
	| { type: 'setToolbar'; shown: boolean }
	/** Ctrl with the wheel, or "A-" or "A+": one pixel smaller or larger. The page waits for `textSize`. */
	| { type: 'stepTextSize'; step: 1 | -1 }
	/** The first diagram was found, or one that needs the pictures of the emoji codes. */
	| { type: 'needEngine'; part: EnginePart }
	/** `from` is the `file` of the `include` that holds this path; without it the document holds it. */
	| { type: 'readInclude'; id: number; path: string; from?: string }
	/**
	 * Ctrl+click on a link that leads out of this document. The address is as the Markdown means it, so somebody else
	 * may have written it: show it only through `shownAddress`.
	 */
	| { type: 'openLink'; address: string }
	/**
	 * The document has no heading with the name that a link in it, or the last `goTo`, asked for. `fragment` is what
	 * stands behind the `#`, as it is written: show it only through `shownAddress`.
	 */
	| { type: 'noHeading'; fragment: string }
	/** For the clipboard. */
	| { type: 'copy'; id: number; text: string }
	/**
	 * The user has clicked twice on "Run". `language` is the first word behind the fence of the code block, `text` its
	 * code as the page shows it. Somebody else may have written both.
	 */
	| { type: 'run'; language: string; text: string }
	/** Sent by our part of the editor build. */
	| { type: 'plainPaste' };

/**
 * `edit` is the number of the view's last edit that is in the text, `outside` counts the changes of
 * the document that this view did not make.
 */
export type TextMessage =
	/** The first text, the answer to `initialized`. */
	| { type: 'load'; text: string; edit: number; outside: number }
	/** Sent after an outside change. */
	| { type: 'documentChanged'; text: string; edit: number; outside: number }
	/** The edit is in the document. */
	| { type: 'written'; edit: number };

/**
 * How a `send` ended. `done`: the box is ticked and the save is over; `saveState` tells whether it
 * worked. `changed`: the document holds something newer than the page knew. In the last two cases
 * nothing was written.
 */
export type SendEnd = 'done' | 'changed' | 'failed';

/**
 * Why the text of the file does not come into the document by itself. `other text`: the text that both
 * started from is not known, so the user has to ask for it. `unreadable`: the encoding cannot read it.
 */
export type FileProblem = 'other text' | 'unreadable';

/**
 * Why a document is not saved. `refused`: VS Code refused our last save, and the reason is not known. `pause`: the user
 * has emptied or deleted the done box, but the file may still have the tick.
 */
export type UnsavedReason = FileProblem | 'refused' | 'pause';

export interface SaveStateSeen {
	/** Whether the file has the whole text. Only true for a document with a ticked done box. */
	saved: boolean;
	/** A `FileProblem` and `pause` can come in every document, also in one without a done box. */
	reason: UnsavedReason | undefined;
}

export type MessageToPage =
	| TextMessage
	/** Comes before the first text and at each change of the setting. Without it the toolbar is in view. */
	| { type: 'toolbar'; shown: boolean }
	/** The user can read and copy the text, but not change it. Comes before the first text, and counts for good. */
	| { type: 'onlyRead' }
	/** The setting `graspmark.view.keywordStyle`, as it is written. Comes like `toolbar`. */
	| { type: 'keywordStyle'; style: unknown }
	/** The size of the text of this document, in pixels. Comes like `toolbar`. */
	| { type: 'textSize'; px: number }
	| ({ type: 'saveState' } & SaveStateSeen)
	| { type: 'sendEnded'; result: SendEnd }
	/** The answer to `needEngine`. No `code` if the file cannot be read. */
	| { type: 'engine'; part: EnginePart; code?: string }
	/**
	 * The answer to `readInclude`. Only `id` if the file may not or cannot be read. `file` is its path relative
	 * to the document, or with `/` at the start to the workspace.
	 */
	| { type: 'include'; id: number; file?: string; text?: string }
	/** The answer to `copy`: whether the clipboard holds the text. */
	| { type: 'copied'; id: number; isCopied: boolean }
	/**
	 * How the scripts of this document run. Comes after `initialized`, and again when the folders of the workspace
	 * change. Without it no code block has the button "Run". `shells` are those that this system can have, each with
	 * its name for the user, and `folder` is the one in which they run.
	 */
	| { type: 'runPlace'; shells: Partial<Record<Shell, string>>; folder: string }
	/** An image file that the page may read was changed, created or deleted. Does not say which one. */
	| { type: 'imagesChanged' }
	/** Another tab covers the view now, or no longer does. Without it the view is in sight. */
	| { type: 'shown'; shown: boolean }
	/**
	 * Go to the place that a link from another file names. `fragment` is what stands behind the `#`, as it is written.
	 * It can come before the first text: the page keeps the last one until then.
	 */
	| { type: 'goTo'; fragment: string };
