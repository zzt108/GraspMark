/**
 * Guards the disk: a diagram may include only files in the folder of the document and in the workspace.
 * Somebody else may have written the diagram, so the text of the path is checked first: only asking
 * Windows for `\\server\share` sends a request to that server. Knows no VS Code. Every path has `/`.
 */
import { promises } from 'fs';
import { sep } from 'path';

export interface IncludeFolders {
	/** The folder of the document. */
	own: string;
	/** The folder of the workspace, which holds that of the document. */
	workspace?: string;
}

export interface IncludeDisk {
	/** The path with all links followed, or nothing if the file system cannot tell it. */
	realPath(path: string): Promise<string | undefined>;
	/** In bytes; nothing for what is not a file. */
	sizeOf(path: string): Promise<number | undefined>;
	read(path: string): Promise<Uint8Array>;
}

export interface IncludedFile {
	/** Relative to the document, or with `/` at the start to the workspace. The same for each spelling of the path. */
	file: string;
	text: string;
}

const SIZE_LIMIT = 1024 * 1024;

/** The files of this computer and of network drives. */
export const fileDisk: IncludeDisk = {
	realPath: async (path) => (await promises.realpath(path)).split(sep).join('/'),
	async sizeOf(path) {
		const found = await promises.stat(path);
		return found.isFile() ? found.size : undefined;
	},
	read: (path) => promises.readFile(path),
};

const partsOf = (path: string) => path.split(/[\\/]/).filter((part) => part !== '' && part !== '.');

/** Goes from a folder along a path, both as names below the outermost folder. Nothing if it leads out of it. */
function follow(folder: string[], path: string): string[] | undefined {
	const names = [...folder];
	for (const part of partsOf(path)) {
		if (part !== '..') names.push(part);
		else if (names.pop() === undefined) return undefined;
	}
	return names.length > 0 ? names : undefined;
}

/** Where the text of the paths leads. Nothing if it may not be read, whatever is on the disk. */
function placeOf({ own, workspace }: IncludeFolders, path: string, from: string | undefined): string | undefined {
	const outermost = workspace ?? own;
	const ownNames = partsOf(own).slice(partsOf(outermost).length);
	const resolve = (address: string, folder: string[]) => {
		// A server, or a drive, a scheme or a second stream of a file.
		if (address === '' || /^[\\/]{2}|[:\0]/.test(address)) return undefined;
		if (!/^[\\/]/.test(address)) return follow(folder, address);
		return workspace === undefined ? undefined : follow([], address);
	};
	const including = from === undefined ? undefined : resolve(from, ownNames);
	if (from !== undefined && !including) return undefined;
	const names = resolve(path, including ? including.slice(0, -1) : ownNames);
	return names && [outermost.replace(/\/$/, ''), ...names].join('/');
}

/** The path below the folder, or nothing for a file outside of it. */
function below(folder: string, file: string): string | undefined {
	const start = folder.endsWith('/') ? folder : `${folder}/`;
	return file.startsWith(start) ? file.slice(start.length) : undefined;
}

/** Nothing if the file may not or cannot be read; nobody is told why. `from` is the `file` that holds the include. */
export async function readInclude(
	disk: IncludeDisk,
	folders: IncludeFolders,
	path: string,
	from?: string
): Promise<IncludedFile | undefined> {
	try {
		const place = placeOf(folders, path, from);
		if (place === undefined) return undefined;
		const realPath = async (wanted: string) => (await disk.realPath(wanted)) ?? wanted;
		const real = await realPath(place);
		const inOwn = below(await realPath(folders.own), real);
		const inWorkspace = folders.workspace === undefined ? undefined : below(await realPath(folders.workspace), real);
		if (inOwn === undefined && inWorkspace === undefined) return undefined;
		const size = await disk.sizeOf(real);
		if (size === undefined || size > SIZE_LIMIT) return undefined;
		const text = Buffer.from(await disk.read(real)).toString('utf8');
		return { file: inOwn ?? `/${inWorkspace}`, text };
	} catch {
		return undefined;
	}
}
