import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { SEND_SIGN } from '../../../src/doneBox';
import { registerAllScenarios } from '../../support/allScenarios';
import { WITH_DONE_BOX, WITHOUT_DONE_BOX } from '../../support/doneBoxExamples';
import { QuestionScript, type Result, SHELLS } from '../../support/questionScripts';

const feature = await loadFeature('features/QuestionFile.feature');

const HEADING = '# Round 1';
const WRITTEN = `> waiting\n\n${HEADING}\n\n- [ ] yes\n\n- [ ] done ${SEND_SIGN}\n`;
const STATE_LINE = '> ✅ **ANSWERED**, é';
const BOM = '\ufeff';

const tickDone = (text: string) => text.replace('- [ ] done', '- [x] done');
const tickAnswer = (text: string) => text.replace('- [ ] yes', '- [x] yes');
const anotherRound = (text: string) => tickDone(text.replace(HEADING, '# Round 2'));

const CHANGES: Record<string, (text: string) => string> = {
	'ticks the done box': tickDone,
	'ticks an answer only': tickAnswer,
	'changes the first line only': (text) => text.replace('> waiting', '> changed'),
	'does nothing': (text) => text,
};

const TEXTS: Record<string, string> = {
	'accents and an emoji': tickDone(WRITTEN).replace('yes', 'árvíztűrő 🙂'),
	'Windows line ends': tickDone(WRITTEN).replaceAll('\n', '\r\n'),
	'a byte order mark': BOM + tickDone(WRITTEN),
	'no line end at the end': tickDone(WRITTEN).trimEnd(),
	'three line ends at the end': `${tickDone(WRITTEN)}\n\n`,
};

const DEFAULTS = ['askInFile (default): whenUseful', 'folder (default):', 'diagrams (default): plantuml'];

const SETTINGS_FILES: Record<string, string | undefined> = {
	'no settings files': undefined,
	'settings files with other settings': '{\n\t"editor.fontSize": 14,\n\t"graspmark.questions.diagramsOld": "none"\n}\n',
	'settings files with commented settings': '{\n\t// "graspmark.questions.diagrams": "none",\n}\n',
};

/** Longer than two looks of a watching script. */
const GOES_ON_MS = 2500;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One script with its question file. */
class Round {
	readonly script: QuestionScript;
	watching: Promise<string> | undefined;
	result: Result | undefined;

	constructor(shell: (typeof SHELLS)[number]) {
		this.script = new QuestionScript(shell);
	}

	get file(): string {
		return join(this.script.project, 'questions.md');
	}
	read(): string {
		return readFileSync(this.file, 'utf8');
	}
	write(text: string): void {
		writeFileSync(this.file, text);
	}
	async written(text: string): Promise<void> {
		this.write(text);
		await this.script.say('written', this.file);
	}
	/** How the watching ends. */
	watch(): Promise<string> {
		this.watching ??= this.script.say('watch', this.file, HEADING).then((said) => `ends with ${said.split(':')[0]}`);
		return this.watching;
	}
	async take(): Promise<Result> {
		this.result = await this.script.run('take', this.file, HEADING, STATE_LINE);
		return this.result;
	}
	async settings(): Promise<string[]> {
		const lines = (await this.script.say('settings', this.script.project)).trimEnd().split('\n');
		return lines.map((line) => line.replace('graspmark.questions.', '').trimEnd());
	}
	/** Asks for the done box of every text, a few at a time. */
	async boxesOf(texts: string[]): Promise<string[]> {
		const found: string[] = [];
		const waiting = [...texts.entries()];
		const work = async () => {
			for (let next = waiting.shift(); next; next = waiting.shift()) {
				const [at, text] = next;
				const example = join(this.script.project, `${at}.md`);
				writeFileSync(example, text);
				found[at] = (await this.script.say('check', example)).trimEnd();
			}
		};
		await Promise.all(Array.from({ length: 4 }, work));
		return found;
	}
}

let rounds: Round[] = [];
let settingName = '';
let text = '';

/** Does the same with both scripts at the same time. */
const both = async (action: (round: Round) => unknown) => {
	await Promise.all(rounds.map(action));
};

/** Expects the same of both scripts, and names them when it is not so. */
async function expectOfBoth<T>(look: (round: Round) => T | Promise<T>, expected: T): Promise<void> {
	const seen = await Promise.all(rounds.map(async (round) => ({ shell: round.script.shell, seen: await look(round) })));
	expect(seen).toEqual(SHELLS.map((shell) => ({ shell, seen: expected })));
}

vi.setConfig({ testTimeout: 60_000 });

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(async () => {
		// Those that still watch end with an error here.
		await both(async (round) => {
			round.watching?.catch(() => undefined);
			await round.script.close();
		});
		rounds = [];
	});

	defineSteps(({ Given, When, Then, And }) => {
		Given('both scripts', () => {
			rounds = SHELLS.map((shell) => new Round(shell));
		});
		Then('they find the same done box as Graspmark in every example of `doneBoxExamples.ts`', async () => {
			const examples = [
				...WITH_DONE_BOX.map(([text, ticked]) => ({ text, box: ticked ? 'ticked' : 'empty' })),
				...WITHOUT_DONE_BOX.map((text) => ({ text, box: 'none' })),
			];
			await expectOfBoth(async (round) => {
				const found = await round.boxesOf(examples.map(({ text }) => text));
				return examples.map(({ text }, at) => ({ text, box: found[at] }));
			}, examples);
		});

		And('the question file was written', () => both((round) => round.written(WRITTEN)));
		And('the answers were read', () => expectOfBoth(async (round) => (await round.take()).code, 0));
		And('the scripts watch', async () => {
			await both((round) => void round.watch());
			await pause(1000);
		});
		for (const Step of [When, And]) {
			Step('the user {string}', (_ctx, does: string) => both((round) => round.write(CHANGES[does]!(round.read()))));
			Step('{string}', async (_ctx, what: string) => {
				if (what === 'another round is written and ticked') return both((round) => round.write(anotherRound(WRITTEN)));
				expect(what).toBe('the file is missing for 2 seconds and comes back ticked');
				await both((round) => rmSync(round.file));
				await pause(2000);
				await both((round) => round.write(tickDone(WRITTEN)));
			});
			Step('the answers are read', () => both((round) => round.take()));
		}
		Then('watching {string}', (_ctx, expected: string) => {
			const goesOn = 'goes on';
			// What should end may take its time.
			return expectOfBoth(
				(round) =>
					expected === goesOn
						? Promise.race([round.watch(), pause(GOES_ON_MS).then(() => goesOn)])
						: round.watch(),
				expected,
			);
		});
		Then('the scripts say that the round was replaced, and the file is unchanged', () =>
			expectOfBoth(
				(round) => ({
					code: round.result!.code,
					said: round.result!.out.toString().split(':')[0],
					text: round.read(),
				}),
				{ code: 3, said: 'replaced', text: anotherRound(WRITTEN) },
			),
		);

		And('a question file with {string}', async (_ctx, name: string) => {
			text = TEXTS[name]!;
			await both((round) => round.written(text));
		});
		Then('only the first line is new and the scripts have printed the old text', () =>
			expectOfBoth(
				(round) => ({ code: round.result!.code, printed: round.result!.out.toString(), text: round.read() }),
				{ code: 0, printed: text, text: text.replace('> waiting', STATE_LINE) },
			),
		);

		And(
			'{string} is set to {string} by the user and to {string} by the project',
			(_ctx, name: string, user: string, project: string) => {
				settingName = name;
				const lineOf = (value: string) => (value === '-' ? '' : `\t"graspmark.questions.${name}": "${value}",\n`);
				return both(({ script }) => {
					script.writeSettings('user', `{\n\t"editor.fontSize": 14,\n${lineOf(user)}}\n`);
					script.writeSettings('project', `{\r\n${lineOf(project).replace('\n', '\r\n')}}\r\n`);
				});
			},
		);
		Then('the scripts say {string} for it', (_ctx, said: string) =>
			expectOfBoth(
				async (round) => (await round.settings()).find((line) => line.startsWith(`${settingName} `)),
				`${settingName} ${said}`,
			),
		);
		And('there are {string}', (_ctx, files: string) => {
			const settings = SETTINGS_FILES[files];
			if (settings === undefined) return;
			return both(({ script }) => {
				script.writeSettings('user', settings);
				script.writeSettings('project', settings);
			});
		});
		Then('the scripts say the three defaults', () => expectOfBoth((round) => round.settings(), DEFAULTS));
	});

	registerAllScenarios(feature, Rule);
});
