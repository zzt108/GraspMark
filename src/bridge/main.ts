/**
 * Where the program of the bridge begins. Without a command it is the MCP server that Claude Code starts for a session.
 * With the command `wait`, Claude starts it in the background. With `check-edit`, Claude Code starts it after Claude has
 * written a file. The same file is also the worker that checks diagrams.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { homedir } from 'os';
import { text } from 'stream/consumers';
import { isMainThread } from 'worker_threads';
import { runEditHook } from './claudeCode/editHook';
import { checkAsWorker } from './diagrams/checkFile';
import { fullError, type Outside, pause } from './outside';
import { bridgeServer } from './server';
import { runWait } from './wait';
import { windowsOf } from './windows';

/** The build puts it in, see `scripts/bridgeBuild.ts`. */
declare const BRIDGE_VERSION: string;

const [, program, command, ...args] = process.argv;
const outside: Outside = { environment: process.env, home: homedir(), program: program!, now: Date.now, pause };

const COMMANDS: Record<string, () => Promise<{ line: string; code: number }>> = {
	wait: () => runWait(args, outside),
	'check-edit': async () => runEditHook(await text(process.stdin), { program: program!, version: BRIDGE_VERSION }),
};
const unknownCommand = async () => ({ line: 'The bridge knows only the commands "wait" and "check-edit".', code: 1 });

async function main(): Promise<void> {
	// Node would print a long line of the bundled program in front of the error.
	process.on('uncaughtException', (error) => {
		process.stderr.write(`The bridge has stopped, because it has made a mistake: ${fullError(error)}\n`, () => process.exit(1));
	});
	if (command === undefined) {
		// From now on the standard output belongs to the protocol. The program ends when Claude Code closes its input.
		await bridgeServer(windowsOf(outside), outside, BRIDGE_VERSION).connect(new StdioServerTransport());
		return;
	}
	const { line, code } = await (COMMANDS[command] ?? unknownCommand)();
	if (line) (code === 0 ? process.stdout : process.stderr).write(`${line}\n`);
	process.exitCode = code;
}

void (isMainThread ? main() : checkAsWorker(BRIDGE_VERSION));
