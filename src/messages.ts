/** The messages between the host and the page. Only types; the page's script names them in comments. */

export type MessageFromPage =
	| { type: 'initialized' }
	/** `edit` numbers the edits of one view, starting at 1. */
	| { type: 'webviewChanged'; text: string; edit: number }
	/** Sent by our part of the editor build. */
	| { type: 'plainPaste' };

/** `edit` is the number of the view's last edit that is in the text. */
export type MessageToPage = { type: 'documentChanged'; text: string; edit: number };
