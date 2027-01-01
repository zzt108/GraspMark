/**
 * The steps of the command "Connect Claude Code": copy the bridge, look whether Claude Code has it already, ask the
 * user, run the line in a terminal. Knows no VS Code: an interface carries out what only VS Code can do.
 */
import { promises } from 'fs';
import { dirname } from 'path';
import { pathForShells } from './bridge/command';
import { fullError } from './bridge/outside';
import { claudeListFile, keyOf } from './questionPlaces';
import { type RunTerminal, sendLine, type UsualTerminalStart } from './runScript';

/** The name of the bridge in Claude Code. */
const NAME = 'graspmark';

/** What VS Code does for the command. */
export interface ConnectWindow {
	/** Shows the line. True only after the user has agreed to run it. */
	agreesTo(line: string): Promise<boolean>;
	openTerminal(start: UsualTerminalStart): RunTerminal;
	tell(message: string): void;
	warn(message: string): void;
}

/** The line reads the same in Bash, PowerShell and cmd. Nothing if a shell would change the path. */
export function connectLine(bridge: string): string | undefined {
	const path = pathForShells(bridge);
	return path && `claude mcp add --scope user ${NAME} -- node ${path}`;
}

/**
 * Whether the settings of Claude Code, as text, have the entry with this path. Not when the text is not whole, as while it
 * is being written: Claude Code itself refuses a second entry of the same name.
 */
export function hasEntry(settings: string, bridge: string): boolean {
	try {
		const args: unknown = JSON.parse(settings)?.mcpServers?.[NAME]?.args;
		return Array.isArray(args) && args.some((arg) => typeof arg === 'string' && keyOf(arg) === keyOf(bridge));
	} catch {
		return false;
	}
}

/** `copyBridge` gives the path of the copy. It never fails. */
export async function connectClaude(
	window: ConnectWindow,
	copyBridge: () => Promise<string>,
	{ environment, home }: { environment: NodeJS.ProcessEnv; home: string },
): Promise<void> {
	let bridge: string;
	try {
		bridge = await copyBridge();
	} catch (error) {
		return window.warn(`Graspmark could not put the bridge into your home folder. ${fullError(error)}`);
	}
	const settings = await promises.readFile(claudeListFile(environment, home), 'utf8').catch(() => '');
	if (hasEntry(settings, bridge)) return window.tell(`Claude Code is already connected to Graspmark. It has the entry "${NAME}" with the path ${bridge}`);
	const line = connectLine(bridge);
	if (!line) return window.warn(`Graspmark cannot connect Claude Code, because a terminal would change this path: ${bridge}`);
	if (!(await window.agreesTo(line))) return;
	// Not in the project: `cmd` would first look there for a program with the name "claude".
	const terminal = window.openTerminal({ name: 'Graspmark: Claude Code', folder: dirname(bridge), isTransient: true });
	terminal.show(true);
	sendLine(terminal, line);
}
