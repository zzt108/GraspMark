import { formatWithOptions } from 'util';

/** Every `console` call since `captureConsole`, with the full values of all arguments, separated by tabs. */
export const logLines: string[] = [];

/**
 * Records instead of forwarding, so that document text reaches no log of the test copy.
 * VS Code defines the `console` methods with a setter that ignores assignments, so they are redefined.
 */
export function captureConsole(): void {
	const options = {
		depth: Infinity,
		breakLength: Infinity,
		maxArrayLength: Infinity,
		maxStringLength: Infinity,
	};
	for (const name of ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const) {
		const capture = (...args: unknown[]) => {
			logLines.push(args.map((arg) => formatWithOptions(options, arg)).join('\t'));
		};
		Object.defineProperty(console, name, { configurable: true, get: () => capture, set: () => { /* a replaced console method stays captured */ } });
	}
}
