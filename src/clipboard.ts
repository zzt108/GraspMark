/** Puts a text on the clipboard and finds out whether it is there. Knows no VS Code. */

export interface Clipboard {
	readText(): PromiseLike<string>;
	writeText(text: string): PromiseLike<void>;
}

const ATTEMPTS = 20;
const PAUSE_MS = 100;

/**
 * Returns whether the clipboard holds the text. Windows refuses it while another program has the clipboard
 * open, and VS Code does not say so. Such a program is usually done in a moment, so this tries for 2 seconds.
 */
export async function copyText(
	clipboard: Clipboard,
	text: string,
	pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
): Promise<boolean> {
	for (let attempt = 1; ; attempt++) {
		try {
			await clipboard.writeText(text);
			if ((await clipboard.readText()) === text) return true;
		} catch {
			// The next attempt may work.
		}
		if (attempt === ATTEMPTS) return false;
		await pause(PAUSE_MS);
	}
}
