/** The question files of the opened folders, their settings and the memory of the bells, through VS Code. */
import { promises } from 'fs';
import { join } from 'path';
import * as vscode from 'vscode';
import { type BellMemory, isQuestionFile, QuestionBell } from './questionBell';
import { diskMemory } from './questionMemory';
import { playSound, soundsOf, thisSoundSystem, type SoundSystem } from './questionSound';

/**
 * Also other names, which `isQuestionFile` leaves out. Each letter in both cases: the search for files minds them, the
 * watcher on Windows does not.
 */
const PATTERN = '**/*-[dD][iI][aA][lL][oO][gG][uU][eE]*.[mM][dD]';
const SETTINGS = 'graspmark.questions';

async function textOf(path: string): Promise<string | undefined> {
	try {
		return await promises.readFile(path, 'utf8');
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
}

function bellOf(file: vscode.Uri, memory: BellMemory, system: SoundSystem): QuestionBell {
	return new QuestionBell({
		file: file.fsPath,
		read: () => textOf(file.fsPath),
		memory,
		wait: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
		// Read each time: the user can change them at any moment.
		sounds: () => soundsOf(vscode.workspace.getConfiguration(SETTINGS, file).get('sound')),
		play: (place) => {
			const name = place === 'wake' ? 'wakeSoundFile' : 'soundFile';
			return playSound(system, place, vscode.workspace.getConfiguration(SETTINGS).get(name));
		},
	});
}

/** Rings for each new round of questions until it is disposed. */
export function watchQuestionFiles(context: vscode.ExtensionContext): vscode.Disposable {
	const memory = diskMemory(join(context.globalStorageUri.fsPath, 'questions'));
	const system = thisSoundSystem(vscode.env.remoteName !== undefined);
	const bells = new Map<string, QuestionBell>();
	let isDisposed = false;

	function report(file: vscode.Uri, atStart = false): void {
		if (isDisposed || file.scheme !== 'file' || !isQuestionFile(file.fsPath)) return;
		const name = file.fsPath.toLowerCase();
		let bell = bells.get(name);
		if (!bell) bells.set(name, (bell = bellOf(file, memory, system)));
		// A failed round must not end the extension, and no text of a file goes into a message.
		bell.report(atStart).then(undefined, () => undefined);
	}

	// First the watcher, so that no file is missed between the two. It also reports files that Git ignores.
	const watcher = vscode.workspace.createFileSystemWatcher(PATTERN);
	watcher.onDidCreate((file) => report(file));
	watcher.onDidChange((file) => report(file));
	// Without any excludes of VS Code.
	vscode.workspace.findFiles(PATTERN, null).then(
		(files) => files.forEach((file) => report(file, true)),
		() => undefined,
	);

	return new vscode.Disposable(() => {
		isDisposed = true;
		watcher.dispose();
		bells.forEach((bell) => bell.stop());
	});
}
