/**
 * What the address of a link means. Somebody else may have written the document, so only websites, mail addresses
 * and files are let through. It looks at the text alone: only asking Windows for `\\server\share` sends a request
 * to that server. Knows no VS Code.
 */
import { posix, win32 } from 'path';
import { fileURLToPath } from 'url';
import { resolvedOnce } from './shownAddress';

export interface LinkFolders {
	/** The folder of the document. An untitled document has none. */
	document?: string;
	/** The folder of the workspace, where an address with `/` at the start begins. */
	workspace?: string;
}

export type LinkTarget =
	/** For the browser or the mail program, as text: a `Uri` of VS Code would change `%26` and `%23`. */
	| { kind: 'web'; address: string }
	/**
	 * `path` is a full path for `Uri.file`, never for `Uri.parse`, which would resolve its `%` once more.
	 * `fragment` is what stands behind the `#`, as it is written: `headings.ts` resolves its codes.
	 * It is missing if nothing stands there.
	 */
	| { kind: 'file'; path: string; fragment?: string }
	| { kind: 'refused' };

const REFUSED: LinkTarget = { kind: 'refused' };

const CONTROL_SIGN = /\p{Cc}/u;
const DRIVE = /^[a-z]:[\\/]/i;

/** The scheme in small letters. `C:\` and `C:/` are a drive. */
const schemeOf = (address: string) =>
	DRIVE.test(address) ? undefined : /^[a-z][a-z\d+.-]*(?=:)/i.exec(address)?.[0].toLowerCase();

/** Only reads the text of the address, and stops at a server that hides behind its slashes. */
function pathOfFileAddress(address: string, windows: boolean): string | undefined {
	// The types of Node 12, which this project uses, do not know the option.
	const toPath = fileURLToPath as (url: string, options: { windows: boolean }) => string;
	try {
		return toPath(address, { windows });
	} catch {
		return undefined;
	}
}

/** Whether a path names a server, a second stream of a file or anything else but a plain place. */
export function isUnsafe(path: string, windows: boolean): boolean {
	const behindDrive = windows && DRIVE.test(path) ? path.slice(2) : path;
	return /^[\\/]{2}/.test(path) || behindDrive.includes(':') || CONTROL_SIGN.test(path);
}

/** Windows does not tell large and small letters apart. */
export function isSameFile(one: string, other: string, platform: string): boolean {
	return one === other || (platform === 'win32' && one.toLowerCase() === other.toLowerCase());
}

export function linkTarget(address: string, folders: LinkFolders, platform: string): LinkTarget {
	// Browsers leave out line breaks and tabs, so `java\nscript:` could mean something else there than here.
	if (CONTROL_SIGN.test(address)) return REFUSED;

	const scheme = schemeOf(address);
	if (scheme === 'http' || scheme === 'https' || scheme === 'mailto') return { kind: 'web', address };
	if (scheme !== undefined && scheme !== 'file') return REFUSED;

	const [written] = address.split('#', 1);
	const fragment = address.slice(written.length + 1);
	const windows = platform === 'win32';
	// Both ways resolve the codes, and nothing behind them does it again. So the check sees the real path.
	const path = scheme === 'file' ? pathOfFileAddress(written, windows) : resolvedOnce(written);
	if (!path || isUnsafe(path, windows)) return REFUSED;

	const { join, normalize } = windows ? win32 : posix;
	const file = (full: string): LinkTarget => ({ kind: 'file', path: full, ...(fragment && { fragment }) });
	if (scheme === 'file' || (windows && DRIVE.test(path))) return file(normalize(path));
	const folder = /^[\\/]/.test(path) ? folders.workspace : folders.document;
	// `join` and not `resolve`: a path with `/` at the start stays on the drive of the folder.
	return folder ? file(join(folder, path)) : REFUSED;
}
