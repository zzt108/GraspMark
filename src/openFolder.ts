/**
 * Opens the folder of a project, in the program of the user or in the file manager of the system. Knows no VS Code.
 * The path of the folder comes from a file of the bridge, so everything is checked here before anything starts.
 */
import { spawn } from 'child_process';
import { posix, win32 } from 'path';
import { isNetworkPath } from './questionPlaces';
import { shownAddress } from './shownAddress';

export const FOLDER_PROGRAM_SETTING = 'graspmark.work.folderProgram';

/** What opening a folder needs from the computer, so that a test starts nothing. */
export interface FolderWindow {
	/** The value of the setting. It can be anything. */
	program(): unknown;
	/** Asks the disk. Nothing if there is neither a file nor a folder. */
	kindOf(path: string): Promise<'file' | 'folder' | undefined>;
	/** Fails if the program does not start. */
	start(program: string, args: string[]): Promise<void>;
	/** Gives the folder to the file manager of the system, and `false` if that did not work. */
	openOutside(folder: string): PromiseLike<boolean>;
	warn(message: string): void;
}

/** The windows of Total Commander that are open get a new tab. */
const TOTAL_COMMANDER = /^totalcmd(64)?\.exe$/i;

/** On Windows, a path without a drive depends on where Graspmark runs. */
const isFullLocal = (path: string, platform: string) =>
	!isNetworkPath(path) && (platform === 'win32' ? /^[a-z]:[\\/]/i.test(path) : posix.isAbsolute(path));

/** Why nothing was opened; nothing when it has worked. */
async function reasonAgainst(window: FolderWindow, folder: string, platform: string): Promise<string | undefined> {
	const shownFolder = shownAddress(folder);
	const setting = window.program() ?? '';
	const program = typeof setting === 'string' ? setting.trim() : undefined;
	// Before the first look at the disk, because that can already send the name of the user to a server.
	if (!isFullLocal(folder, platform)) return `it is not a folder on this computer: ${shownFolder}`;
	if (program !== '' && !(program && isFullLocal(program, platform) && /\.exe$/i.test(program))) {
		return `the setting "${FOLDER_PROGRAM_SETTING}" has to be the full path of an .exe file on this computer`;
	}
	// Windows would start a program that lies in the place of the folder.
	if ((await window.kindOf(folder)) !== 'folder') return `there is no folder at ${shownFolder}`;
	if (!program) return (await window.openOutside(folder)) ? undefined : `the file manager did not open ${shownFolder}`;
	if ((await window.kindOf(program)) !== 'file') return `there is no program at ${shownAddress(program)}`;
	const options = TOTAL_COMMANDER.test(win32.basename(program)) ? ['/O', '/T'] : [];
	try {
		await window.start(program, [...options, folder]);
		return undefined;
	} catch {
		return `this program did not start: ${shownAddress(program)}`;
	}
}

/** Never fails. If it opens nothing, a message says why. */
export async function openFolder(window: FolderWindow, folder: string, platform: string): Promise<void> {
	const reason = await reasonAgainst(window, folder, platform).catch(() => `it did not work: ${shownAddress(folder)}`);
	if (reason !== undefined) window.warn(`Graspmark cannot open the folder, because ${reason}.`);
}

/** Starts a program without a shell, which could read a path as a command. The program goes on when VS Code ends. */
export function startProgram(program: string, args: string[], start: typeof spawn = spawn): Promise<void> {
	// The editor itself is such a program: with this variable it would start without a window.
	const { ELECTRON_RUN_AS_NODE: _asNode, ...env } = process.env;
	return new Promise((resolve, reject) => {
		// In the folder of the program: in that of the project, Windows could load a library of the project.
		const started = start(program, args, { cwd: win32.dirname(program), detached: true, env, shell: false, stdio: 'ignore' });
		started.once('error', reject);
		started.once('spawn', () => {
			started.unref();
			resolve();
		});
	});
}
