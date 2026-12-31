/**
 * Where the program of the bridge begins. Without a command it is the MCP server that Claude Code starts for a session.
 * With the command `wait`, Claude starts it in the background.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { homedir } from 'os';
import { type Outside, pause } from './outside';
import { bridgeServer } from './server';
import { runWait } from './wait';
import { windowsOf } from './windows';

/** The build puts it in, see `scripts/bridgeBuild.ts`. */
declare const BRIDGE_VERSION: string;

const [, program, command, ...args] = process.argv;
const outside: Outside = { environment: process.env, home: homedir(), program: program!, now: Date.now, pause };

// Node would print the text of the error and paths, and Claude Code keeps what a server prints there.
process.on('uncaughtException', () => {
	process.stderr.write('The bridge has stopped, because it has made a mistake.\n', () => process.exit(1));
});

async function main(): Promise<void> {
	if (command === undefined) {
		// From now on the standard output belongs to the protocol. The program ends when Claude Code closes its input.
		await bridgeServer(windowsOf(outside), outside, BRIDGE_VERSION).connect(new StdioServerTransport());
		return;
	}
	const { line, code } = command === 'wait' ? await runWait(args, outside) : { line: 'The bridge knows only the command "wait".', code: 1 };
	(code === 0 ? process.stdout : process.stderr).write(`${line}\n`);
	process.exitCode = code;
}

void main();
