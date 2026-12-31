/** Where the program of the bridge begins. Claude starts it with the command `wait`. */
import { homedir } from 'os';
import { type Outside, pause } from './outside';
import { runWait } from './wait';

const [, program, command, ...args] = process.argv;
const outside: Outside = { environment: process.env, home: homedir(), program: program!, now: Date.now, pause };

async function main(): Promise<void> {
	const { line, code } = command === 'wait' ? await runWait(args, outside) : { line: 'The bridge knows only the command "wait".', code: 1 };
	(code === 0 ? process.stdout : process.stderr).write(`${line}\n`);
	process.exitCode = code;
}

void main();
