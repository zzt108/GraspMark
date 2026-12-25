/**
 * What kind of address an image in the text has, and what to load for it. The browser's own `URL`
 * decides, so that no spelling can mean one thing here and another when the image is loaded.
 */

/** Addresses of folders as the page sees them, with a `/` at the end. Without one, nothing local is found. */
export interface ImageFolders {
	/** The folder of the document. */
	document?: string;
	/** The folder that an address with `/` at its start begins in. */
	workspace?: string;
}

export type ImageAddress =
	| { kind: 'embedded' | 'local'; load: string }
	/** `server` is the name to show before anything is loaded. */
	| { kind: 'web'; load: string; server: string }
	/** Never loaded. */
	| { kind: 'none' };

const NONE: ImageAddress = { kind: 'none' };

/** Stands for "no server named"; `.invalid` can never exist. */
const NOWHERE = 'https://nowhere.invalid/';

function parsed(address: string, base?: string): URL | undefined {
	try {
		return new URL(address, base);
	} catch {
		return undefined;
	}
}

const web = (url: URL): ImageAddress =>
	url.protocol === 'https:' ? { kind: 'web', load: url.href, server: url.host } : NONE;

/** `address` is what the Markdown means, without its escapes and angle brackets. */
export function imageAddress(address: string, folders: ImageFolders): ImageAddress {
	const trimmed = address.trim();
	if (!trimmed) return NONE;
	// Not through `URL`: an embedded image can be megabytes long.
	if (/^data:/i.test(trimmed)) return /^data:image\//i.test(trimmed) ? { kind: 'embedded', load: trimmed } : NONE;

	const absolute = parsed(trimmed);
	if (absolute) return web(absolute);

	const relative = parsed(trimmed, NOWHERE);
	if (!relative) return NONE;
	// `//server/a.png` names a server without a protocol.
	if (relative.origin !== new URL(NOWHERE).origin) return web(relative);

	const fromWorkspace = /^[\\/]/.test(trimmed);
	const folder = fromWorkspace ? folders.workspace : folders.document;
	if (!folder) return NONE;
	const local = parsed(fromWorkspace ? `.${relative.pathname}${relative.search}` : trimmed, folder);
	// A folder is no image, and VS Code would write its path to a log.
	if (!local || local.pathname.endsWith('/')) return NONE;
	return local.origin === new URL(folder).origin ? { kind: 'local', load: local.href } : NONE;
}
