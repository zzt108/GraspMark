/** The question files, their settings and the memory of the bells, through VS Code. */
import { promises } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import * as vscode from 'vscode';
import { type BellMemory, isQuestionFile, QuestionBell } from './questionBell';
import { diskMemory } from './questionMemory';
import { addressOfTab, claudeListFile, Look, LOOK_MS, rememberedFiles, soundChoice } from './questionPlaces';
import { soundsOf, thisSoundSystem, type SoundSystem } from './questionSound';
import { giveSounds, playPlace, type ReadSetting } from './soundSettings';
import type { News } from './spokenSignal';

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

const isOutside = (file: vscode.Uri) => vscode.workspace.getWorkspaceFolder(file) === undefined;

function choiceFor(file: vscode.Uri) {
	const settings = vscode.workspace.getConfiguration(SETTINGS, file);
	return soundChoice(isOutside(file), settings.get('sound'), settings.inspect('sound')?.globalValue);
}

const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

const readSetting: ReadSetting = (name) => vscode.workspace.getConfiguration(SETTINGS).get(name);

/** The sounds that Claude asks for through the bridge: for a question elsewhere, or for finished work. */
export function giveSoundsFor(path: string, news: News): Promise<void> {
	const system = thisSoundSystem(vscode.env.remoteName !== undefined);
	const sounds = soundsOf(choiceFor(vscode.Uri.file(path)).sound);
	return giveSounds(sounds, (place) => playPlace(system, readSetting, path, place, news), wait);
}

function bellOf(file: vscode.Uri, memory: BellMemory, system: SoundSystem): QuestionBell {
	return new QuestionBell({
		file: file.fsPath,
		read: () => textOf(file.fsPath),
		memory,
		wait,
		sounds: () => soundsOf(choiceFor(file).sound),
		remembersSilent: () => choiceFor(file).remembersSilent,
		play: (place) => playPlace(system, readSetting, file.fsPath, place),
	});
}

/** The files of the tabs, also of tabs that VS Code has restored and not loaded yet. */
function tabFiles(): string[] {
	return vscode.window.tabGroups.all
		.flatMap((group) => group.tabs)
		.map(({ input }) => addressOfTab<vscode.Uri>(input))
		.flatMap((uri) => (uri?.scheme === 'file' ? [uri.fsPath] : []));
}

/** Also tells which question files it has found so far, opened in VS Code or not. */
export interface QuestionFileWatch extends vscode.Disposable {
	files(): string[];
}

/** Rings for each new round of questions until it is disposed. */
export function watchQuestionFiles(context: vscode.ExtensionContext): QuestionFileWatch {
	const storage = context.globalStorageUri.fsPath;
	const memory = diskMemory(join(storage, 'questions'));
	// A folder of its own: the memory deletes files in `questions` by the beginning of their name.
	const remembered = rememberedFiles(join(storage, 'question-files'));
	const system = thisSoundSystem(vscode.env.remoteName !== undefined);
	const bells = new Map<string, QuestionBell>();
	const files = new Map<string, string>();
	let isDisposed = false;

	function report(file: vscode.Uri, atStart = false): void {
		if (isDisposed || file.scheme !== 'file' || !isQuestionFile(file.fsPath)) return;
		const name = file.fsPath.toLowerCase();
		let bell = bells.get(name);
		if (!bell) {
			bells.set(name, (bell = bellOf(file, memory, system)));
			files.set(name, file.fsPath);
			void remembered.add(file.fsPath);
		}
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

	const look = new Look(
		claudeListFile(process.env, homedir()),
		remembered,
		{
			tabs: tabFiles,
			isOpened: (file) => !isOutside(vscode.Uri.file(file)),
			folder: () => vscode.workspace.getConfiguration(SETTINGS).inspect('folder')?.globalValue,
		},
		(file, atStart) => report(vscode.Uri.file(file), atStart),
	);
	let next: NodeJS.Timeout | undefined;
	async function lookAgain(): Promise<void> {
		await look.look().catch(() => undefined);
		if (!isDisposed) next = setTimeout(lookAgain, LOOK_MS);
	}
	// Elsewhere no sound can come, so there is nothing to look for.
	if (system.platform === 'win32' && !system.isRemote) void lookAgain();

	return {
		files: () => [...files.values()],
		dispose: () => {
			isDisposed = true;
			if (next) clearTimeout(next);
			watcher.dispose();
			bells.forEach((bell) => bell.stop());
		},
	};
}
