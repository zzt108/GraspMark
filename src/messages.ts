/** The messages between the host and the page. Only types; the page's script names them in comments. */

export type MessageFromPage =
	| { type: 'initialized' }
	/**
	 * The whole text. `edit` numbers the edits of one view, starting at 1. `outside` is the number of
	 * the newest outside change that the text knows.
	 */
	| { type: 'webviewChanged'; text: string; edit: number; outside: number }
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

export type MessageToPage =
	| TextMessage
	/** An image file that the page may read was changed, created or deleted. Does not say which one. */
	| { type: 'imagesChanged' };
