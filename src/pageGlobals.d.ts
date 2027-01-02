/** What VS Code gives to the script of a page. Its own types cover only the host. */
declare function acquireVsCodeApi(): {
	postMessage(message: unknown): void;
	/** What the page has kept, also over a restart. */
	getState(): any;
	setState(state: unknown): void;
};

/** esbuild writes an imported style file next to the script. */
declare module '*.css';
