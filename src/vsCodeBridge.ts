/** What the bridge can ask of this window, through VS Code. No path, no text of a file and no key goes into a log. */
import { homedir } from 'os';
import { join } from 'path';
import * as vscode from 'vscode';
import { bridgeFolder, fullError } from './bridge/outside';
import { keepBridgeCopy } from './bridgeCopy';
import type { BridgeWindow } from './bridgeServer';
import { FocusTime, listenUntilStopped } from './bridgeWindow';
import { commandsFor, type OpenCommand, type OpenGroup, PageOpener, type PagePlace } from './pageOpening';
import { claudeFolder, keyOf } from './questionPlaces';
import { setUpClaude, type SetUpWindow, updateSkill } from './setUpClaude';
import { InstalledSkill } from './skillCopy';
import { FORMATTED_VIEW } from './switchView';
import { fileTabOf } from './vsCodeLinks';
import { giveSoundsFor } from './vsCodeQuestions';
import { openTerminal } from './vsCodeTerminal';

/** The views of Graspmark, which know more about unsaved changes than VS Code. */
interface Views {
	hasUnsaved(path: string): boolean;
}

function openGroups(): OpenGroup[] {
	const { all, activeTabGroup } = vscode.window.tabGroups;
	return all.map((group) => ({
		column: group.viewColumn,
		isActive: group === activeTabGroup,
		tabs: group.tabs.map((tab) => ({ file: fileTabOf(tab), isInFront: tab.isActive })),
	}));
}

/** Shows the page and leaves the keyboard where it is. */
async function showPage(place: PagePlace): Promise<void> {
	const file = vscode.Uri.file(place.path);
	const { viewColumn } = vscode.window.tabGroups.activeTabGroup;
	const [first, instead] = commandsFor(place, viewColumn);
	const run = ({ command, options }: OpenCommand) => vscode.commands.executeCommand(command, file, FORMATTED_VIEW, options);
	try {
		await run(first);
	} catch (error) {
		if (!instead) throw error;
		await run(instead);
	}
}

/** A text that is open anywhere in this window. It only compares the paths. */
const isTextUnsaved = (path: string) =>
	vscode.workspace.textDocuments.some(
		({ uri, isDirty }) => isDirty && uri.scheme === 'file' && keyOf(uri.fsPath) === keyOf(path),
	);

function bridgeWindow(views: Views, focus: FocusTime): BridgeWindow {
	const opener = new PageOpener(
		{
			groups: openGroups,
			hasFocus: () => vscode.window.state.focused,
			show: showPage,
			// VS Code can tell of a new group with its tab in one piece, which is no change of a tab.
			onTabsChanged: (listener) =>
				vscode.Disposable.from(
					vscode.window.tabGroups.onDidChangeTabs(listener),
					vscode.window.tabGroups.onDidChangeTabGroups(listener),
				),
		},
		process.platform,
	);
	return {
		folders: () =>
			(vscode.workspace.workspaceFolders ?? []).flatMap(({ uri }) => (uri.scheme === 'file' ? [uri.fsPath] : [])),
		lastFocus: () => focus.last,
		open: (path) => opener.open(path),
		hasUnsaved: (path) => isTextUnsaved(path) || views.hasUnsaved(path),
		playFinished: (path) => giveSoundsFor(path, 'finished'),
		playSignal: (path) => giveSoundsFor(path, 'new'),
	};
}

const thisComputer = () => ({ environment: process.env, home: homedir() });

const copyOf = (context: vscode.ExtensionContext) => keepBridgeCopy(context.asAbsolutePath('dist'), bridgeFolder(thisComputer()));

function skillOf(context: vscode.ExtensionContext): InstalledSkill {
	const { environment, home } = thisComputer();
	return new InstalledSkill(
		context.asAbsolutePath('claude-plugin/skills/graspmark'),
		join(claudeFolder(environment, home), 'skills', 'graspmark'),
		bridgeFolder({ environment, home }),
		String(context.extension.packageJSON.version),
	);
}

const setUpWindow: SetUpWindow = {
	openTerminal,
	warn: (message) => void vscode.window.showWarningMessage(message),
	tell: (message) => void vscode.window.showInformationMessage(message),
	ask: async ({ text, detail, buttons }) =>
		vscode.window.showInformationMessage(text, { modal: detail !== undefined, detail }, ...buttons),
};

/** Nothing waits for this, and a failure does not end the extension: an old bridge and an old skill still work. */
export function updateParts(context: vscode.ExtensionContext): void {
	copyOf(context).catch((error: unknown) => console.error(`Graspmark: the bridge was not copied. ${fullError(error)}`));
	updateSkill(setUpWindow, skillOf(context), thisComputer()).catch((error: unknown) =>
		console.error(`Graspmark: the skill was not updated. ${fullError(error)}`),
	);
}

/** The command "Set up Claude Code". */
export function setUpClaudeCode(context: vscode.ExtensionContext): Promise<void> {
	return setUpClaude(setUpWindow, () => copyOf(context), skillOf(context), thisComputer());
}

/** Listens for Claude until it is disposed. Nothing waits for the start, and a failure does not end the extension. */
export function listenForBridge(views: Views): vscode.Disposable {
	const focus = new FocusTime(vscode.window.state.focused);
	const changes = vscode.window.onDidChangeWindowState(({ focused }) => focus.changed(focused));
	const listener = listenUntilStopped(
		bridgeWindow(views, focus),
		bridgeFolder(thisComputer()),
		(line) => console.error(line),
	);
	return vscode.Disposable.from(changes, new vscode.Disposable(() => listener.stop()));
}
