/** The parts of the window for the bridge that need no VS Code: its last focus, and the life of its listener. */
import { type BridgeWindow, startBridgeServer } from './bridgeServer';

/** When the window had the focus last. The bridge takes the newest one of several windows. */
export class FocusTime {
	private lost = 0;

	constructor(private hasFocus: boolean) {}

	/** VS Code also tells of other changes of the window, so the same value can come again. */
	changed(hasFocus: boolean): void {
		if (this.hasFocus && !hasFocus) this.lost = Date.now();
		this.hasFocus = hasFocus;
	}

	/** In milliseconds; 0 if the window never had the focus. */
	get last(): number {
		return this.hasFocus ? Date.now() : this.lost;
	}
}

/** Starts the listener, and closes it when it is stopped, also if it has not started by then. It never fails. */
export function listenUntilStopped(
	window: BridgeWindow,
	bridgeFolder: string,
	log: (line: string) => void,
): { started: Promise<void>; stop(): void } {
	let isStopped = false;
	let close: (() => void) | undefined;
	const started = startBridgeServer(window, bridgeFolder).then((listener) => {
		if (!listener.isListening) return log(`Graspmark: Claude cannot open pages here (${listener.code})`);
		if (isStopped) return listener.close();
		close = () => listener.close();
	});
	return {
		started,
		stop() {
			isStopped = true;
			close?.();
			close = undefined;
		},
	};
}
