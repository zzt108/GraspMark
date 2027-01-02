/**
 * The bridge with the commands and the exit codes of the scripts of the skill, so that the same examples run against
 * all three. The rounds of these examples have a heading that `hand_over` would not accept, so this program notes itself
 * what `place` and `hand_over` note.
 */
import { appendFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { partsOf } from './waiting';
import { handedOver } from '../../src/bridge/dialogue';
import { memoryOfFile, projectMemory, saveMemory } from '../../src/bridge/memory';
import { type Outside, pause } from '../../src/bridge/outside';
import { take } from '../../src/bridge/take';
import { waitForUser } from '../../src/bridge/wait';

const [, program, command, file] = process.argv as string[];
const { HAPPENED, STOP, HOLD, PAUSE } = process.env as Record<string, string>;
/** This file is there while the bridge has named the command with `--after-pause` last. */
const IS_AFTER_PAUSE = `${program}-after-pause`;

let waits = 0;
const outside: Outside = {
	environment: process.env,
	home: dirname(program!),
	program: program!,
	now: Date.now,
	/** The same as the hooks of the scripts do. */
	async pause(milliseconds) {
		appendFileSync(HAPPENED!, `wait ${milliseconds / 1000}\n`);
		waits++;
		while (!existsSync(STOP!) && existsSync(HOLD!) && !existsSync(`${HOLD}-${waits}`)) await pause(50);
		if (existsSync(STOP!)) process.exit(9);
		await pause(1000 * Number(PAUSE));
	},
};

async function memoryNow() {
	const known = await memoryOfFile(file!, outside);
	if (known) return known;
	const next = { number: 1, beginning: '# Round 1', given: Date.now() };
	const { begin } = await projectMemory(dirname(file!), outside).read();
	await begin({ file: file!, work: 'Round', state: 'new', next, earlier: [], changed: Date.now() });
	return (await memoryOfFile(file!, outside))!;
}

const COMMANDS: Record<string, () => Promise<number>> = {
	async written() {
		const { path, dialogue } = await memoryNow();
		await saveMemory({ path, dialogue: handedOver(dialogue, await readFile(file!, 'utf8'), outside.now()) }, outside);
		return 0;
	},
	async watch() {
		const { path } = await memoryNow();
		const isAfterPause = existsSync(IS_AFTER_PAUSE);
		const { is, says } = await waitForUser(path, isAfterPause, outside);
		if (is === 'paused' && partsOf(/node ".*$/.exec(says)![0]).isAfterPause) writeFileSync(IS_AFTER_PAUSE, '');
		process.stdout.write(`${is}: ${says}\n`);
		return 0;
	},
	async take() {
		await memoryNow();
		const answer = await take(file!, outside);
		if (answer.is === 'taken') {
			rmSync(IS_AFTER_PAUSE, { force: true });
			process.stdout.write(answer.text);
			return 0;
		}
		process.stdout.write(`${answer.is}: ${file}\n`);
		return answer.is === 'paused' ? 4 : 3;
	},
};

void COMMANDS[command!]!().then((code) => (process.exitCode = code));
