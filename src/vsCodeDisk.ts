/** The file of a document through VS Code: reading, encoding, its time and its changes. */
import { constants, promises } from 'fs';
import { sep } from 'path';
import * as vscode from 'vscode';
import { foldersOf } from './documentImages';
import type { Disk } from './fileOnDisk';
import { fileDisk, type IncludeDisk, type IncludedFile, readInclude } from './includeFiles';
import { withLineEndings } from './textChange';

/** Stands for a character that an encoding cannot read. A text can also hold it as its own. */
const UNREADABLE = '\uFFFD';

/** The file of a document. Only a file of this computer or a network drive gets another time. */
export function diskOf(document: vscode.TextDocument): Disk {
	const { uri } = document;
	const isFile = uri.scheme === 'file';
	const encode = (text: string) => vscode.workspace.encode(text, { encoding: document.encoding });
	const decode = (bytes: Uint8Array) => vscode.workspace.decode(bytes, { encoding: document.encoding });
	return {
		async read() {
			const bytes = await vscode.workspace.fs.readFile(uri);
			const text = await decode(bytes);
			const isReadable = !text.includes(UNREADABLE) || endsWith(bytes, await encode(text));
			// VS Code gives mixed line endings one form when it opens a file.
			return { text: withLineEndings(text, '\n'), isReadable };
		},
		readTime: async () => (isFile ? (await promises.stat(uri.fsPath)).mtimeMs : (await vscode.workspace.fs.stat(uri)).mtime),
		async setTime(time) {
			// In seconds.
			if (isFile) await promises.utimes(uri.fsPath, (await promises.stat(uri.fsPath)).atime, time / 1000);
		},
		async isWritable() {
			if (!isFile) return true;
			return promises.access(uri.fsPath, constants.W_OK).then(
				() => true,
				() => false
			);
		},
		asSaved: async (text) => decode(await encode(text)),
	};
}

/** The bytes can have a mark for the encoding in front. */
const endsWith = (bytes: Uint8Array, end: Uint8Array) =>
	end.length <= bytes.length && Buffer.from(bytes.subarray(bytes.length - end.length)).equals(end);

/** The files through VS Code, which does not tell where a link leads. */
function vsCodeIncludeDisk(folder: vscode.Uri): IncludeDisk {
	const at = (path: string) => folder.with({ path });
	return {
		realPath: async () => undefined,
		async sizeOf(path) {
			const { type, size } = await vscode.workspace.fs.stat(at(path));
			return type & vscode.FileType.File ? size : undefined;
		},
		read: async (path) => vscode.workspace.fs.readFile(at(path)),
	};
}

/** Reads a file that a diagram of the document includes, from the folders that images may come from. */
export async function readIncludeOf(
	document: vscode.TextDocument,
	path: string,
	from: string | undefined
): Promise<IncludedFile | undefined> {
	const folders = foldersOf(document);
	if (!folders) return undefined;
	const { own, workspace } = folders;
	const isFile = own.scheme === 'file';
	const pathOf = (folder: vscode.Uri) => (isFile ? folder.fsPath.split(sep).join('/') : folder.path);
	const disk = isFile ? fileDisk : vsCodeIncludeDisk(own);
	return readInclude(disk, { own: pathOf(own), workspace: workspace && pathOf(workspace) }, path, from);
}

/** Calls `changed` after the file of the document was written, also by VS Code itself. */
export function watchFile({ uri }: vscode.TextDocument, changed: () => void): vscode.Disposable {
	// Not by its name, which can hold signs of a pattern.
	const pattern = new vscode.RelativePattern(vscode.Uri.joinPath(uri, '..'), '*');
	const watcher = vscode.workspace.createFileSystemWatcher(pattern);
	const tell = (file: vscode.Uri) => {
		if (file.path.toLowerCase() === uri.path.toLowerCase()) changed();
	};
	watcher.onDidChange(tell);
	watcher.onDidCreate(tell);
	return watcher;
}
