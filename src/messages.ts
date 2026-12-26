/** The messages between the host and the page. Only types; the page's script names them in comments. */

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
	/** The gear on the toolbar was clicked. */
	| { type: 'openSettings' }
	/** "Hide toolbar" or "Show toolbar" was clicked. The page waits for `toolbar`, which comes when the setting is written. */
	| { type: 'setToolbar'; shown: boolean }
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
 * Why a document could not be saved. `newer text`: another program has written the file since VS Code
 * loaded or saved it. `refused`: VS Code refused our last save, and the reason is not known.
 */
export type UnsavedReason = 'newer text' | 'refused';

export interface SaveStateSeen {
	/** Whether the file has the whole text. Only true for a document with a ticked done box. */
	saved: boolean;
	/** `newer text` holds also after the box was emptied, until the document is saved or loaded again. */
	reason: UnsavedReason | undefined;
}

export type MessageToPage =
	| TextMessage
	/** Comes before the first text and at each change of the setting. Without it the toolbar is in view. */
	| { type: 'toolbar'; shown: boolean }
	| ({ type: 'saveState' } & SaveStateSeen)
	| { type: 'sendEnded'; result: SendEnd }
	/** An image file that the page may read was changed, created or deleted. Does not say which one. */
	| { type: 'imagesChanged' };
