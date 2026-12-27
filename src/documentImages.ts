/** The folders in which the images of a document are, and the watching of the image files in them. */
import { readdirSync } from 'fs';
import * as vscode from 'vscode';

const IMAGE_ENDINGS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico'];
/** Changes of image files that follow each other faster are reported together. */
const COLLECT_IMAGES_MS = 200;

/** The folders in which the images of a document are looked for. */
export interface DocumentFolders {
	/** The folder of the document. */
	own: vscode.Uri;
	workspace?: vscode.Uri;
}

/** Nothing for a document without a file, such as an untitled one. */
export function foldersOf(document: vscode.TextDocument): DocumentFolders | undefined {
	const workspace = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
	if (!workspace && document.uri.scheme !== 'file') return undefined;
	return { own: vscode.Uri.joinPath(document.uri, '..'), workspace };
}

const IMAGE_FILES = `*.{${[...IMAGE_ENDINGS, ...IMAGE_ENDINGS.map((ending) => ending.toUpperCase())].join(',')}}`;

/**
 * The image files to watch. All of the workspace, which VS Code watches anyway. Outside of one only the
 * folder of the document and those directly in it: it can be the home folder, with everything below.
 */
function imagePatterns({ own, workspace }: DocumentFolders): vscode.RelativePattern[] {
	if (workspace) return [new vscode.RelativePattern(workspace, `**/${IMAGE_FILES}`)];
	const folders = [own];
	try {
		for (const entry of readdirSync(own.fsPath, { withFileTypes: true })) {
			if (entry.isDirectory()) folders.push(vscode.Uri.joinPath(own, entry.name));
		}
	} catch {
		// Without the list the folder of the document is still watched.
	}
	return folders.map((folder) => new vscode.RelativePattern(folder, IMAGE_FILES));
}

/** Calls `changed` after an image file of the document's folders was written, created or deleted. */
export function watchImages(folders: DocumentFolders, changed: () => void): vscode.Disposable {
	const watchers = imagePatterns(folders).map((pattern) => vscode.workspace.createFileSystemWatcher(pattern));
	let collecting: ReturnType<typeof setTimeout> | undefined;
	const collect = () => {
		collecting ??= setTimeout(() => {
			collecting = undefined;
			changed();
		}, COLLECT_IMAGES_MS);
	};
	for (const watcher of watchers) {
		watcher.onDidChange(collect);
		watcher.onDidCreate(collect);
		watcher.onDidDelete(collect);
	}
	return new vscode.Disposable(() => {
		if (collecting !== undefined) clearTimeout(collecting);
		for (const watcher of watchers) watcher.dispose();
	});
}
