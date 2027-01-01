/** A stand-in for Claude Code in a shell. It only knows `mcp add`, and it writes into folders of the test. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const NOTES = 'claude-runs.txt';

/** It notes its arguments, and writes the entry of the server as the real one does. */
const PROGRAM = `const { appendFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const args = process.argv.slice(2);
appendFileSync(join(__dirname, '${NOTES}'), JSON.stringify(args) + '\\n');
const at = args.indexOf('--');
if (args[0] === 'mcp' && args[1] === 'add' && at > 0) {
	const [command, ...rest] = args.slice(at + 1);
	const mcpServers = { [args[at - 1]]: { type: 'stdio', command, args: rest, env: {} } };
	writeFileSync(join(process.env.CLAUDE_CONFIG_DIR, '.claude.json'), JSON.stringify({ mcpServers }));
	console.log('The stand-in for Claude Code has added ' + args[at - 1] + '.');
}
`;

/** Writes the stand-in. The folder has to stand first in `PATH`. */
export function writeFalseClaude(folder: string): void {
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, 'claude-stand-in.cjs'), PROGRAM);
	writeFileSync(join(folder, 'claude.cmd'), `@"${process.execPath}" "%~dp0claude-stand-in.cjs" %*\r\n`);
	const node = process.execPath.replaceAll('\\', '/');
	writeFileSync(join(folder, 'claude'), `#!/bin/sh\nexec "${node}" "$(dirname "$0")/claude-stand-in.cjs" "$@"\n`, { mode: 0o755 });
}

/** The arguments of each run. */
export function runsOfClaude(folder: string): string[][] {
	try {
		return readFileSync(join(folder, NOTES), 'utf8').trimEnd().split('\n').map((line) => JSON.parse(line) as string[]);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
		throw error;
	}
}
