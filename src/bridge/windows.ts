/** What the tools of the bridge ask the windows of VS Code. */
import { PROTOCOL } from '../bridgeMessages';
import { ask, openWindows, windowFor } from './openWindows';
import type { Outside } from './outside';

/** Whether the page of a question file is there now. */
export type Opening =
	| { is: 'opened' }
	| { is: 'no window' }
	/** The window has not opened it. */
	| { is: 'failed' }
	/** The bridge and the window do not understand each other. `update` is the older one of them. */
	| { is: 'other protocol'; update: 'bridge' | 'Graspmark' };

/** The caller hands it in, so that a test can give a false one. No call fails. */
export interface Windows {
	/** Opens the file in the window that has its project, else in the one that the user has used last. */
	open(file: string): Promise<Opening>;
	/**
	 * Whether one of the windows has changes of this file that are not saved. A window that does not answer at all counts
	 * as closed, and without a window nothing is unsaved. It is also `true` while a window that is there does not tell.
	 */
	hasUnsaved(file: string): Promise<boolean>;
	/** Asks one window for the sound of finished work. It gives `false` when no window has answered. */
	playFinished(file: string): Promise<boolean>;
	/** The same for the signal of a new question. */
	playSignal(file: string): Promise<boolean>;
}

/** How long the bridge waits for an answer, in milliseconds. */
export interface Patience {
	/** For everything but a page. A window that needs longer for `hello` is left out. */
	answer: number;
	/** VS Code can need some seconds for a page. The window gives up before the bridge does, see `bridgeServer.ts`. */
	page: number;
}

const PATIENCE: Patience = { answer: 1000, page: 15_000 };

export function windowsOf(outside: Outside, patience = PATIENCE): Windows {
	const now = () => openWindows(outside, patience.answer);
	/** Asks the one window that the page would go to. Whether it plays, it decides by the settings of the user. */
	async function play(sound: 'finished' | 'signal', path: string): Promise<boolean> {
		const window = windowFor(path, await now());
		const answer = window && (await ask(window.file, sound, { path }, patience.answer));
		return answer?.is === 'asked';
	}
	return {
		async open(path) {
			const window = windowFor(path, await now());
			if (!window) return { is: 'no window' };
			if (window.protocol !== PROTOCOL) {
				return { is: 'other protocol', update: window.protocol > PROTOCOL ? 'bridge' : 'Graspmark' };
			}
			const answer = await ask(window.file, 'open', { path }, patience.page);
			return { is: answer?.is === 'opened' ? 'opened' : 'failed' };
		},

		async hasUnsaved(path) {
			const answers = await Promise.all((await now()).map(({ file }) => ask(file, 'unsaved', { path }, patience.answer)));
			// Only a clear "no" counts, because an answer of the user could be lost.
			return answers.some((answer) => answer?.isUnsaved !== false);
		},

		playFinished: (path) => play('finished', path),
		playSignal: (path) => play('signal', path),
	};
}
