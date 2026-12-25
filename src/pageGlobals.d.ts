/** What VS Code gives to the script of a page. Its own types cover only the host. */
declare function acquireVsCodeApi(): { postMessage(message: unknown): void };
