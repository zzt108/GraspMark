/** The file of a document through VS Code: reading, encoding, its time and its changes. */
import { constants, promises } from 'fs';
import * as vscode from 'vscode';
import type { Disk } from './fileOnDisk';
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
