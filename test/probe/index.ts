import * as fs from 'fs';
import * as path from 'path';
import { formatWithOptions } from 'util';
import * as vscode from 'vscode';
import { Observations, OBSERVATIONS_PATH_VARIABLE, WORK_FOLDER_VARIABLE } from './observations';

const VIEW_TYPE = 'markdownEditor.customEditor';
const READY_LIMIT_MS = 30000;
/** The host logs `initialized` before it sends the text to the page, so wait before closing. */
const SETTLE_MS = 1000;

const logLines: string[] = [];

/**
 * Records instead of forwarding, so that document text reaches no log of the test copy.
 * VS Code defines the `console` methods with a setter that ignores assignments, so they are redefined.
 */
function captureConsole(): void {
	const options = {
		depth: Infinity,
		breakLength: Infinity,
		maxArrayLength: Infinity,
		maxStringLength: Infinity,
	};
	for (const name of ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const) {
		const capture = (...args: unknown[]) => {
			logLines.push(formatWithOptions(options, ...(args as [unknown, ...unknown[]])));
		};
		Object.defineProperty(console, name, { configurable: true, get: () => capture, set: () => {} });
	}
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function waitForLogLine(matches: (line: string) => boolean, limitMs: number): Promise<void> {
	const end = Date.now() + limitMs;
	while (!logLines.some(matches) && Date.now() < end) {
		await sleep(50);
	}
}

function requiredVariable(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`${name} is not set; start the probe through runProbe.ts.`);
	}
	return value;
}

async function openInFormattedView(file: string): Promise<void> {
	await vscode.commands.executeCommand('vscode.openWith', vscode.Uri.file(file), VIEW_TYPE);
	await waitForLogLine(
		(line) => line.startsWith('onDidReceiveMessage') && line.includes('initialized'),
		READY_LIMIT_MS,
	);
	await sleep(SETTLE_MS);
	await vscode.commands.executeCommand('workbench.action.closeAllEditors');
}

/** Entry point called by VS Code (`--extensionTestsPath`). */
export async function run(): Promise<void> {
	// Before the first action, which is what activates the extension.
	captureConsole();
	const observations: Observations = { logLines };
	try {
		await openInFormattedView(path.join(requiredVariable(WORK_FOLDER_VARIABLE), 'plain.md'));
	} catch (error) {
		observations.harnessError = error instanceof Error ? error.message : String(error);
	}
	fs.writeFileSync(
		requiredVariable(OBSERVATIONS_PATH_VARIABLE),
		JSON.stringify(observations, null, '\t'),
		'utf8',
	);
}
