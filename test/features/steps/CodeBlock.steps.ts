import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, vi } from 'vitest';
import { runScript } from '../../../src/runScript.ts';
import { registerAllScenarios } from '../../support/allScenarios';
import { ALL_PROGRAMS, standInSystem, standInWindow } from '../../support/runWindow';

const feature = await loadFeature('features/CodeBlock.feature');

const GIT_BASH = join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe');

let top: string;
let computer: ReturnType<typeof standInSystem>;
let vsCode: ReturnType<typeof standInWindow>;

const run = (language: string, text: string, document: string) =>
	runScript(vsCode.window, computer.system, { language, text }, document);

/** Starts the program of the terminal for real, types the line into it, and waits for its end. */
async function carryOut(): Promise<void> {
	const [terminal] = vsCode.terminals;
	terminal.integrate();
	const { program, folder } = terminal.start;
	// Interactive, else it does not read the profile. Its history goes into its home folder.
	const bash = spawn(program, ['-i'], { cwd: folder, env: { ...process.env, HOME: computer.system.home }, windowsHide: true });
	bash.stdin.end(`${terminal.lines()[0]}\nexit\n`);
	bash.stdout.resume();
	bash.stderr.resume();
	await once(bash, 'close');
}

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	BeforeEachScenario(() => {
		top = mkdtempSync(join(tmpdir(), 'graspmark-code-'));
		for (const folder of ['project/.doc', 'notes', 'elsewhere']) mkdirSync(join(top, folder), { recursive: true });
		computer = standInSystem(top, ALL_PROGRAMS);
		vsCode = standInWindow({ workspace: [join(top, 'project')] });
	});
	AfterEachScenario(() => rmSync(top, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

	defineSteps(({ Given, When, Then, And }) => {
		Given('a computer without PowerShell, Bash and cmd', () => {
			for (const program of ALL_PROGRAMS) rmSync(join(top, program));
		});
		Given('a profile of Bash that goes to the folder {string}', (_ctx, folder: string) => {
			writeFileSync(join(computer.system.home, '.bashrc'), `cd '${join(top, folder)}'\n`);
			vsCode = standInWindow({ workspace: [join(top, 'project')], git: GIT_BASH.replace('bash.exe', 'git.exe') });
		});
		Given('the user has {string} the project', (_ctx, trust: string) => {
			vsCode = standInWindow({ workspace: [join(top, 'project')], isTrusted: trust === 'trusted' });
		});

		When('the user runs a {string} script in the document {string}', (_ctx, language: string, document: string) =>
			run(language, 'echo a', join(top, document)),
		);
		When(
			'the user runs a {string} script in the document {string}, which writes the file {string}',
			async (_ctx, language: string, document: string, file: string) => {
				await run(language, `echo a > ${file}`, join(top, document));
				await carryOut();
			},
		);
		When('the user runs a {string} script in a document in a network folder', (_ctx, language: string) =>
			run(language, 'echo a', '\\\\server\\share\\a.md'),
		);
		When('the formatted view asks to run {string} with the language {string}', (_ctx, text: string, language: string) =>
			run(language, text.replace('(U+200B)', '\u200b'), join(top, 'project', 'a.md')),
		);
		When('the terminal closes', () => vsCode.terminals[0].close());

		Then('a new terminal opens in the folder {string}', (_ctx, folder: string) => {
			expect(vsCode.terminals.map(({ start }) => start.folder)).toEqual([join(top, folder)]);
		});
		Then('{string} is in the folder {string}', (_ctx, file: string, folder: string) => {
			expect(readdirSync(join(top, folder))).toContain(file);
		});
		And('the folder {string} is empty', (_ctx, folder: string) => {
			expect(readdirSync(join(top, folder))).toEqual([]);
		});
		Then('the message is {string}', (_ctx, message: string) => {
			expect(vsCode.messages).toEqual([message]);
		});
		const nothingStarted = () => {
			expect(vsCode.terminals).toEqual([]);
			expect(readdirSync(computer.system.temporary)).toEqual([]);
		};
		Then('there is no terminal and no script file', nothingStarted);
		And('there is no terminal and no script file', nothingStarted);
		And('there is no message', () => {
			expect(vsCode.messages).toEqual([]);
		});
		Then('there is a script file', () => {
			expect(computer.scripts()).toHaveLength(1);
		});
		Then('the script file is gone', () => vi.waitFor(() => expect(readdirSync(computer.system.temporary)).toEqual([]), 5000));
	});

	registerAllScenarios(feature, Rule);
});
