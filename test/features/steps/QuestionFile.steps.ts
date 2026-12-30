import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { SEND_SIGN } from '../../../src/doneBox';
import { registerAllScenarios } from '../../support/allScenarios';
import { WITH_DONE_BOX, WITHOUT_DONE_BOX } from '../../support/doneBoxExamples';
import { QuestionScript, type Result, SHELLS, SOUND } from '../../support/questionScripts';

const feature = await loadFeature('features/QuestionFile.feature');

const HEADING = '# Round 1';
const WRITTEN = `> waiting\n\n${HEADING}\n\n- [ ] yes\n\n- [ ] done ${SEND_SIGN}\n`;
const STATE_LINE = '> ✅ **ANSWERED**, é';
const FINISHED_LINE = '> ✅ **FINISHED**, é';
const BOM = '\ufeff';

const tickDone = (text: string) => text.replace('- [ ] done', '- [x] done');
const tickAnswer = (text: string) => text.replace('- [ ] yes', '- [x] yes');
const OTHER_HEADING = '# Round 2';
const anotherRound = (text: string) => text.replace(HEADING, OTHER_HEADING);
/** What the texts of the examples stand for: "\n" is a line end, "\u00e9" the letter with this number. */
const decoded = (text: string) => JSON.parse(`"${text}"`) as string;

const CHANGES: Record<string, (text: string) => string> = {
	'ticks the done box': tickDone,
	'ticks an answer only': tickAnswer,
	'changes the first line only': (text) => text.replace('> waiting', '> changed'),
	'does nothing': (text) => text,
	'empties the done box': (text) => text.replace('- [x] done', '- [ ] done'),
	'deletes the line of the done box': (text) => text.replace(/^- \[.\] done.*\n/m, ''),
	'adds an invisible sign to an answer': (text) => text.replace('yes', 'yes\u00ad'),
};

const TEXTS: Record<string, string> = {
	'accents and an emoji': tickDone(WRITTEN).replace('yes', 'árvíztűrő 🙂'),
	'Windows line ends': tickDone(WRITTEN).replaceAll('\n', '\r\n'),
	'a byte order mark': BOM + tickDone(WRITTEN),
	'no line end at the end': tickDone(WRITTEN).trimEnd(),
	'three line ends at the end': `${tickDone(WRITTEN)}\n\n`,
};

const DEFAULTS = [
	'askInFile (default): whenUseful',
	'folder (default):',
	'diagrams (default): plantuml',
	'sound (default): once',
];

const SETTINGS_FILES: Record<string, string | undefined> = {
	'no settings files': undefined,
	'settings files with other settings': '{\n\t"editor.fontSize": 14,\n\t"graspmark.questions.diagramsOld": "none"\n}\n',
	'settings files with commented settings': '{\n\t// "graspmark.questions.diagrams": "none",\n}\n',
};

const DELAY = 'a delay after its end';
const NO_SOUND = 'a file that is no sound';

/** The files that the example with four files sets. */
const OWN_SOUNDS = {
	soundFile: 'question.wav',
	wakeSoundFile: 'question wake.wav',
	handoffSoundFile: 'handoff.wav',
	handoffWakeSoundFile: 'handoff wake.WAV',
};

const settingsText = (settings: Record<string, string>) =>
	JSON.stringify(Object.fromEntries(Object.entries(settings).map(([name, value]) => [`graspmark.questions.${name}`, value])), null, '\t');

/**
 * What the user hears, as the examples say it: a sound counts when it has started and ended. `watch` waits for a second
 * at a time, and looks at the file after each.
 */
function heardOf(happened: string[]): string {
	const said: string[] = [];
	const lines = happened.filter((line) => !line.startsWith('refused '));
	let looks = 0;
	for (let line = lines.shift(); line; line = lines.shift()) {
		if (line === 'wait 1') {
			looks++;
			continue;
		}
		if (said.length > 0 && looks >= 12) said.push(DELAY);
		looks = 0;
		const path = /^start (.+)$/.exec(line)?.[1];
		// The signal of bash plays beside the watching.
		while (path && lines[0] === 'wait 1') lines.shift();
		if (path && lines[0] === `end ${path}`) {
			lines.shift();
			said.push(basename(path));
		} else said.push(line === 'wait 12' ? DELAY : line);
	}
	return said.join(', ') || 'nothing';
}

/** One script with its question file. */
class Round {
	readonly script: QuestionScript;
	watching: Promise<string> | undefined;
	result: Result | undefined;
	/** The file before the answers were read, or before the work was finished. */
	before = '';
	private heading = HEADING;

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
	watch(heading = this.heading): Promise<string> {
		return this.ends(() => this.script.watch(this.file, heading));
	}
	/** With `changes` between the first looks. */
	watchStepByStep(...changes: (() => unknown)[]): Promise<string> {
		const { heading } = this;
		return this.ends(() => this.script.watchStepByStep(this.file, heading, changes));
	}
	/** Until a sound must have begun. */
	async watchLong(): Promise<void> {
		this.script.pause = 0.05;
		void this.watch();
		await this.script.watchedLong();
	}
	async stopWatching(): Promise<void> {
		this.watching?.catch(() => undefined);
		this.watching = undefined;
		await this.script.stopWatching();
	}
	async writeAnotherRound(): Promise<void> {
		this.heading = OTHER_HEADING;
		await this.written(anotherRound(WRITTEN));
	}
	async finish(): Promise<void> {
		this.before = this.read();
		this.result = await this.script.run('finish', this.file, HEADING, FINISHED_LINE);
	}
	private ends(start: () => Promise<string>): Promise<string> {
		this.watching ??= start().then((said) => `ends with ${said.split(':')[0]}`);
		return this.watching;
	}
	async take(): Promise<Result> {
		this.before = this.read();
		this.result = await this.script.run('take', this.file, HEADING, STATE_LINE);
		return this.result;
	}
	async settings(): Promise<string[]> {
		const lines = (await this.script.say('settings', this.script.project)).trimEnd().split('\n');
		return lines.map((line) => line.replace('graspmark.questions.', '').trimEnd());
	}
	/** The path of a sound that can be played, unless its name says something else. */
	soundFile(name: string): string {
		if (name.startsWith('//')) return name;
		const path = join(this.script.project, name === NO_SOUND ? `${name}.wav` : name);
		mkdirSync(dirname(path), { recursive: true });
		if (name === 'a file that does not exist') return `${path}.wav`;
		writeFileSync(path, name === NO_SOUND ? 'text' : SOUND);
		return name.includes('/') ? name : path;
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
		Then('for every text in the list `doneBoxExamples.ts` they say the same as Graspmark: no done box, an empty one or a ticked one', async () => {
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
			await expectOfBoth((round) => round.script.goesOn(), true);
		});
		// Held there, because the signal could come before a slow start of the other script is over.
		And('the scripts watch, and have played the wake-up sound', () =>
			both((round) => round.script.watchAndHold(() => round.watch())),
		);
		And('the scripts have said "paused"', async () => {
			await expectOfBoth((round) => round.watch(), 'ends with paused');
			await both((round) => (round.watching = undefined));
		});
		for (const Step of [When, And]) {
			Step('the scripts watch for a long time', () => both((round) => round.watchLong()));
		}
		And('Claude stops the watching', () => both((round) => round.stopWatching()));
		And('Claude has written another round', () => both((round) => round.writeAnotherRound()));
		And(
			'Claude writes another round between two looks of the scripts, and the watching {string}',
			async (_ctx, end: string) => {
				await expectOfBoth((round) => round.watchStepByStep(() => round.writeAnotherRound()), end);
				await both((round) => (round.watching = undefined));
			},
		);
		When('each script watches twice at the same time, for a long time', () =>
			both(async (round) => {
				round.script.pause = 0.05;
				// It ends with an error when the example is over.
				round.script.say('watch', round.file, HEADING).catch(() => undefined);
				void round.watch();
				await round.script.watchedLong(2);
			}),
		);
		Then('the user hears the signal {string} once', (_ctx, name: string) =>
			expectOfBoth((round) => round.script.happened.filter((line) => line.startsWith('start ') && basename(line) === name).length, 1),
		);
		When('Claude says that the work is finished', () => both((round) => round.finish()));
		Then('only the first line has changed again', () =>
			expectOfBoth(
				(round) => ({ code: round.result!.code, said: round.result!.out.toString(), hasOnlyNewLine: round.read() === round.before.replace(STATE_LINE, FINISHED_LINE) }),
				{ code: 0, said: '', hasOnlyNewLine: true },
			),
		);
		When('a script looks once while the file is empty, and then the file comes back as it was', () =>
			both((round) => {
				const before = round.read();
				void round.watchStepByStep(
					() => round.write(''),
					() => round.write(before),
				);
			}),
		);
		for (const Step of [Then, And]) Step('the scripts say only "paused", and the file is unchanged', () =>
			expectOfBoth(
				(round) => ({
					code: round.result!.code,
					said: round.result!.out.toString().split(':')[0],
					lines: round.result!.out.toString().trimEnd().split('\n').length,
					isUnchanged: round.read() === round.before,
				}),
				{ code: 4, said: 'paused', lines: 1, isUnchanged: true },
			),
		);
		for (const Step of [When, And]) {
			Step('the user {string}', (_ctx, does: string) => both((round) => {
				round.write(CHANGES[does]!(round.read()));
				round.script.release();
			}));
			Step('{string}', async (_ctx, what: string) => {
				if (what === 'another round is written') return both((round) => round.write(anotherRound(WRITTEN)));
				if (what === 'another round is written and ticked') {
					return both((round) => round.write(tickDone(anotherRound(WRITTEN))));
				}
				const lose = {
					'the file is missing for a moment and comes back ticked': (round: Round) => rmSync(round.file),
					'the file is empty for a moment and comes back ticked': (round: Round) => round.write(''),
				}[what]!;
				await both(lose);
				await expectOfBoth((round) => round.script.goesOn(), true);
				await both((round) => round.write(tickDone(WRITTEN)));
			});
			Step('the answers are read', () => both((round) => round.take()));
		}
		for (const Step of [Then, And]) Step('watching {string}', (_ctx, expected: string) => {
			const goesOn = 'goes on';
			return expectOfBoth(async (round) => {
				const end = round.watch();
				// What should end may take its time.
				return expected === goesOn && (await round.script.goesOn()) ? goesOn : end;
			}, expected);
		});
		And('the question file was written with {string} in the place of its heading', (_ctx, lines: string) =>
			both((round) => round.written(WRITTEN.replace(HEADING, decoded(lines)))),
		);
		And('the scripts watch for the heading {string}', (_ctx, heading: string) =>
			both((round) => void round.watch(decoded(heading))),
		);
		Then('the scripts say that the round was replaced, and the file is unchanged', () =>
			expectOfBoth(
				(round) => ({
					code: round.result!.code,
					said: round.result!.out.toString().split(':')[0],
					text: round.read(),
				}),
				{ code: 3, said: 'replaced', text: tickDone(anotherRound(WRITTEN)) },
			),
		);

		And('a question file with {string}', async (_ctx, name: string) => {
			text = TEXTS[name]!;
			await both((round) => round.write(text));
		});
		Then('only the first line has changed, and Claude got the text as it was before', () =>
			expectOfBoth(
				(round) => ({ code: round.result!.code, printed: round.result!.out.toString(), text: round.read() }),
				{ code: 0, printed: text, text: text.replace('> waiting', STATE_LINE) },
			),
		);

		And(
			'{string} is set to {string} by the user and to {string} by the project',
			(_ctx, name: string, user: string, project: string) => {
				settingName = name;
				const lineOf = (value: string) => {
					if (value === '-') return '';
					const number = /^the number (\d+)$/.exec(value)?.[1];
					return `\t"graspmark.questions.${name}": ${number ?? `"${value}"`},\n`;
				};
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
		Then('the scripts say the four defaults', () => expectOfBoth((round) => round.settings(), DEFAULTS));

		And('{string} is set to the file {string} by the {string}', (_ctx, name: string, file: string, who: string) =>
			both((round) =>
				round.script.writeSettings(who as 'user' | 'project', settingsText({ [name]: round.soundFile(file) })),
			),
		);
		And('another program holds the settings file of the {string}', (_ctx, who: string) =>
			both((round) => round.script.holdSettings(who as 'user' | 'project')),
		);
		And('another program keeps the scripts from deleting their sign for the new round', () =>
			both((round) => round.script.holdMarker()),
		);
		And('the other program ends', () => both((round) => round.script.letMarkerGo()));
		Then('the scripts end with an error instead of the settings', () =>
			expectOfBoth(async (round) => {
				const { code, out, errors } = await round.script.run('settings', round.script.project);
				return { code, said: out.toString(), hasError: errors !== '' };
			}, { code: 1, said: '', hasError: true }),
		);
		And('"sound" is set to "twice", and each of the four sounds to a file of its own', () =>
			both((round) => {
				const files = Object.entries(OWN_SOUNDS).map(([name, file]) => [name, round.soundFile(file)]);
				round.script.writeSettings('user', settingsText({ sound: 'twice', ...Object.fromEntries(files) }));
			}),
		);
		When('Claude hands the work over to a new session', () =>
			expectOfBoth(async (round) => round.script.say('handoff', round.script.project), ''),
		);
		for (const Step of [Then, And]) {
			Step('the user hears {string}', (_ctx, heard: string) =>
				expectOfBoth(async (round) => {
					const now = () => heardOf(round.script.happened);
					// In bash the signal is a program of its own, which can be slow to start.
					await vi.waitUntil(() => now() === heard, { timeout: 10_000 }).catch(() => undefined);
					return now();
				}, heard),
			);
		}
		And('the scripts have opened no other sound', () =>
			expectOfBoth((round) => round.script.happened.filter((line) => line.startsWith('refused ')), []),
		);
	});

	registerAllScenarios(feature, Rule);
});
