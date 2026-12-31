/**
 * The requests that the bridge sends to a window of VS Code, and the answers. Both sides use this file. Each request is
 * one short `POST` with JSON to `127.0.0.1`: `/hello`, `/open` and so on. Knows no VS Code.
 */

/**
 * The number of the protocol. It goes up when a bridge and a window with different numbers would not understand each
 * other. Who has another number learns it from `hello`, so `hello` itself, the key and the file of the window keep their
 * form for ever.
 */
export const PROTOCOL = 1;

/** What a window writes into its small file, so that the bridge finds it. */
export interface WindowFile {
	port: number;
	/** The key. It is new and random at each start of a window. */
	token: string;
	/** The process that listens. When it is gone, the file is worth nothing. */
	pid: number;
}

/** The folder of these files, in the folder of the bridge. */
export const WINDOWS_FOLDER = 'windows';
/** The end of the name of such a file. Any other name is a file that is still being written. */
export const WINDOW_FILE_END = '.json';

export interface Hello {
	protocol: number;
	/** The opened folders, as VS Code names them. */
	folders: string[];
	/** The time in milliseconds at which the window had the focus last; 0 if it never had it. */
	lastFocus: number;
}

/** What each request gets. All but `hello` send a `FileRequest`. */
export interface Answers {
	hello: Hello;
	/** The page is there. */
	open: { is: 'opened' };
	/** Whether this window has changes of the file that are not saved. */
	unsaved: { isUnsaved: boolean };
	/** The sound of finished work. The answer comes before the sound, and also when the user has turned sounds off. */
	finished: { is: 'asked' };
	/** The signal for a new question. The answer comes as with `finished`. */
	signal: { is: 'asked' };
}

export type RequestName = keyof Answers;

export interface FileRequest {
	/** The whole path. Never a text of the file. */
	path: string;
}

/** Why a window does not do what it was asked. Only these words: a path or the text of an error could get into a log. */
export type Reason =
	/** The request names another address than the one of the window, as a web page with a false name would. */
	| 'host'
	/** The request comes from a web page. */
	| 'origin'
	| 'key'
	/** The request has no known name, or not the right form. */
	| 'request'
	/** The path is not one of a Markdown file on a drive of this computer. */
	| 'path'
	/** There is no such file. */
	| 'missing'
	/** VS Code could not do it. */
	| 'failed';

export interface Refused {
	refused: Reason;
}

/** The address of a window, which is also the only `Host` that it accepts. */
export const HOST = '127.0.0.1';
export const addressOf = (port: number) => `${HOST}:${port}`;

/** The header `Authorization` of each request. */
export const keyHeader = (token: string) => `Bearer ${token}`;
