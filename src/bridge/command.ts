/** The command with which Claude waits for the user in the background, as it is written in the answers of the bridge. */
import type { Outside } from './outside';

export const AFTER_PAUSE = '--after-pause';

/** How Claude goes on when the user has to act. */
export type WaitStep =
	/** Claude starts exactly this command in the background. */
	| { next: 'wait'; command: string }
	/** There is no command, because a shell would change the path. Claude has to ask in the chat for the answer. */
	| { next: 'chat' };

/** Signs that Bash or PowerShell read between quotation marks. For PowerShell the curved ones are quotation marks too. */
const READ_BY_SHELL = /[$`"\u201c-\u201e]/;

/**
 * A path between quotation marks, as Bash, PowerShell and cmd read it in the same way. Nothing if one of them would
 * change it.
 */
export function pathForShells(path: string): string | undefined {
	// Bash would take away each backslash of a path without quotation marks, and some with them.
	const written = process.platform === 'win32' ? path.replace(/\\/g, '/') : path;
	return READ_BY_SHELL.test(written) ? undefined : `"${written}"`;
}

/** `memory` is the path of the memory of the dialogue. After a pause, the command does not tell the same pause again. */
export function waitStep(memory: string, { program }: Outside, isAfterPause = false): WaitStep {
	const [bridge, dialogue] = [program, memory].map(pathForShells);
	if (!bridge || !dialogue) return { next: 'chat' };
	return { next: 'wait', command: `node ${bridge} wait ${dialogue}${isAfterPause ? ` ${AFTER_PAUSE}` : ''}` };
}
