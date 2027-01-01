import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { SEND_SIGN } from '../../../src/doneBox';
import { isQuestionFile, QuestionBell } from '../../../src/questionBell';
import { diskMemory } from '../../../src/questionMemory';
import { type Place, playSound, soundsOf, type SoundSystem, thisSoundSystem } from '../../../src/questionSound';
import { playPlace } from '../../../src/soundSettings';
import { spokenSignal } from '../../../src/spokenSignal';
import { PAUSED, withStateLine } from '../../../src/stateLine';
import { ROOT } from '../../support/paths';
import { Projects } from '../../support/projectsOnDisk';
import { registerAllScenarios } from '../../support/allScenarios';
import { readWindowObservations } from '../../support/observed';
import { FALSE_PLAYER, SOUND } from '../../support/questionScripts';

const feature = await loadFeature('features/Sound.feature');

const NO_SOUND = 'a file that is no sound';

/** A computer of the user with folders of its own, whose player only notes what it would play. */
class Computer {
	readonly folder = mkdtempSync(join(tmpdir(), 'graspmark-sound-'));
	private readonly happenedFile = join(this.folder, 'happened');
	private readonly player = join(this.folder, 'player.ps1');
	readonly files: Partial<Record<Place, string>> = {};
	private readonly real = thisSoundSystem(false);
	questionFile = '';
	hasVoice = true;
	volume: unknown = 100;
	system: SoundSystem;

	constructor() {
		writeFileSync(this.happenedFile, '');
		writeFileSync(this.player, FALSE_PLAYER);
		this.system = {
			...this.real,
			run: (program, args, options) => {
				const command = args.at(-1)!;
				// The user would hear any other way to play a sound.
				expect(command).not.toMatch(/(?<!New-Object Media\.)SoundPlayer|SystemSounds|Beep/i);
				expect(command).not.toMatch(/(?<!New-Object System\.Speech\.Synthesis\.)SpeechSynthesizer|SAPI|SpVoice/i);
				expect(options.windowsHide).toBe(true);
				const silent = `Invoke-Expression ([IO.File]::ReadAllText($env:FALSE_PLAYER)); ${command}`;
				const env = { ...options.env, HAPPENED: this.happenedFile, FALSE_PLAYER: this.player, NO_VOICE: this.hasVoice ? '' : '1' };
				return this.real.run(program, [...args.slice(0, -1), silent], { env, windowsHide: true });
			},
		};
	}

	/** The path of a sound that can be played, unless its name says something else. */
	soundFile(name: string): string {
		if (name.startsWith('//')) return name;
		// No program takes this sign, so no file can have it.
		if (name === 'a path with a zero sign') return join(this.folder, 'ring\u0000.wav');
		const path = join(this.folder, name === NO_SOUND ? `${name}.wav` : name);
		mkdirSync(dirname(path), { recursive: true });
		if (name === 'a file that does not exist') return `${path}.wav`;
		writeFileSync(path, name === NO_SOUND ? 'text' : SOUND);
		// A relative path starts in the folder of the tests, where it is set as it stands.
		return name.includes('/') ? name : path;
	}

	get happened(): string[] {
		return readFileSync(this.happenedFile, 'utf8').split('\n').slice(0, -1);
	}

	/** A sound counts when it has started and ended, a spoken text when the voice has said it. */
	get heard(): string {
		const { happened } = this;
		const heard = happened.flatMap((line, at) => {
			if (line.startsWith('spoken ')) return [line.slice(7)];
			return line.startsWith('start ') && happened[at + 1] === `end ${line.slice(6)}` ? [basename(line.slice(6))] : [];
		});
		return heard.join(', ') || 'nothing';
	}

	play(place: Place): Promise<void> {
		return playSound(this.system, place, this.files[place]);
	}

	giveSignal(): Promise<void> {
		const settings = { signal: 'spoken', voiceVolume: this.volume, soundFile: this.files.signal, wakeSoundFile: '' };
		return playPlace(this.system, (name) => settings[name], this.questionFile, 'signal');
	}

	close(): void {
		rmSync(this.folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
}

const WHERE: Record<string, Partial<SoundSystem>> = {
	'on Linux': { platform: 'linux' },
	'on macOS': { platform: 'darwin' },
	'in a remote window': { isRemote: true },
};

const HEADING = '# Round 1';
const WAITING = `> waiting\n\n${HEADING}\n\n- [ ] yes\n\n- [ ] done ${SEND_SIGN}\n`;
const tick = (text: string) => text.replace('- [ ] done', '- [x] done');
const untick = (text: string) => text.replace('- [x] done', '- [ ] done');
const answer = (text: string) => text.replace('- [ ] yes', '- [x] yes');
const firstLine = (text: string) => text.replace('> waiting', '> changed');
const otherRound = (text: string) => text.replace(HEADING, '# Round 2');

/** Time that passes only when a test says so. */
class Clock {
	now = 0;
	private timers: { at: number; end: () => void }[] = [];
	wait = (milliseconds: number) =>
		new Promise<void>((end) => this.timers.push({ at: this.now + milliseconds, end }));
	/** Lets everything happen that is due within so many seconds. */
	async pass(seconds: number): Promise<void> {
		const until = this.now + seconds * 1000;
		for (;;) {
			// All that needs no time.
			await new Promise((resolve) => setImmediate(resolve));
			const next = this.timers.sort((one, other) => one.at - other.at)[0];
			if (!next || next.at > until) break;
			this.timers.shift();
			this.now = next.at;
			next.end();
		}
		this.now = until;
	}
}

/** One question file, and the windows of VS Code that watch it. */
class Desk {
	readonly folder = mkdtempSync(join(tmpdir(), 'graspmark-bell-'));
	readonly clock = new Clock();
	sound = 'once';
	/** Most examples are about the sounds. */
	signal: unknown = 'soundFile';
	text: string | undefined;
	/** Another program keeps the file, so that it cannot be read. */
	isHeld = false;
	memoryFolder = join(this.folder, 'memory');
	file = 'C:\\Shop\\Shop-dialogue.md';
	/** When each sound began, its place, and the file of Windows or the spoken text. */
	readonly heard: { at: number; place: Place; usual: string }[] = [];
	private windows: QuestionBell[] = [];

	/** Opens a window that sees the file under this path. */
	open(file = this.file): QuestionBell {
		const system = {
			platform: 'win32',
			environment: { SystemRoot: 'C:\\Windows' },
			isRemote: false,
		};
		const bell = new QuestionBell({
			file,
			read: async () => {
				if (this.isHeld) throw new Error('held');
				return this.text;
			},
			memory: diskMemory(this.memoryFolder),
			wait: this.clock.wait,
			sounds: () => soundsOf(this.sound),
			play: (place) =>
				playSound(
					{
						...system,
						run: async (_program, _args, { env }) => {
							const usual = `${env.USUAL_SOUND}${env.SPOKEN_TEXT ? `, voice: ${env.SPOKEN_TEXT}` : ''}`;
							this.heard.push({ at: this.clock.now, place, usual });
						},
					},
					place,
					'',
					{ text: spokenSignal(this.signal, file), volume: 100 },
				),
		});
		this.windows.push(bell);
		return bell;
	}

	closeWindows(): void {
		for (const bell of this.windows.splice(0)) bell.stop();
	}

	/** Writes the file; the windows are told, and then so many seconds pass. */
	async write(text: string | undefined, seconds = 30): Promise<void> {
		this.text = text;
		if (this.windows.length === 0) this.open();
		if (isQuestionFile(this.file)) for (const bell of this.windows) void bell.report();
		await this.clock.pass(seconds);
	}

	async start(): Promise<void> {
		void this.open().report(true);
		await this.clock.pass(30);
	}

	get said(): string {
		const names = this.heard.map(({ place }) => (place === 'wake' ? 'wake-up sound' : 'signal'));
		return names.join(', ') || 'nothing';
	}

	/** The files of Windows, with the time from a wake-up sound to its signal. */
	get files(): string {
		const said = this.heard.map(({ at, usual }, index) => {
			const before = this.heard[index - 1];
			return before?.place === 'wake' ? `${(at - before.at) / 1000} seconds after its end, ${usual}` : usual;
		});
		return said.join(', ') || 'nothing';
	}

	close(): void {
		this.closeWindows();
		rmSync(this.folder, { recursive: true, force: true });
	}
}

/** Until the wake-up sound has been played: a second of a still file, and a little more. */
const TO_WAKE = 3;
/** Half a second before the signal is due: a second of a still file, and 12 seconds after the wake-up sound. */
const TO_SIGNAL = 12.5;

/** What can happen in the file, as the examples say it. */
const HAPPENS: Record<string, (desk: Desk) => Promise<void>> = {
	'a new question file is written with an empty done box': (desk) => desk.write(WAITING),
	'another round is written into the file': async (desk) => {
		await desk.write(WAITING);
		await desk.write(otherRound(WAITING));
	},
	'the user answers after the wake-up sound': async (desk) => {
		await desk.write(WAITING, TO_WAKE);
		await desk.write(tick(WAITING));
	},
	'the user answers after the wake-up sound, then empties the done box': async (desk) => {
		await desk.write(WAITING, TO_WAKE);
		await desk.write(tick(WAITING), TO_WAKE);
		await desk.write(WAITING);
	},
	'after the signal, the user changes an answer and saves': async (desk) => {
		await desk.write(WAITING);
		await desk.write(answer(WAITING));
	},
	'after the signal, the user answers, then empties the done box': async (desk) => {
		await desk.write(WAITING);
		await desk.write(tick(WAITING));
		await desk.write(WAITING);
	},
	'after the signal, the user answers, then pauses in Graspmark': async (desk) => {
		await desk.write(WAITING);
		await desk.write(tick(WAITING));
		await desk.write(withStateLine(WAITING, PAUSED));
	},
	'after the signal, only the first line changes': async (desk) => {
		await desk.write(WAITING);
		await desk.write(firstLine(WAITING));
	},
	'another round is written between the wake-up sound and the signal': async (desk) => {
		await desk.write(WAITING, TO_WAKE);
		await desk.write(otherRound(WAITING));
	},
	'the file is deleted after the wake-up sound': async (desk) => {
		await desk.write(WAITING, TO_WAKE);
		await desk.write(undefined);
	},
	'the file is written in two steps, and the done box comes last': async (desk) => {
		await desk.write(WAITING.split('- [ ] done')[0]!, 0.5);
		await desk.write(WAITING);
	},
	'after an answered round, a program writes a new heading, and empties the box later': async (desk) => {
		await desk.write(tick(WAITING));
		await desk.write(tick(otherRound(WAITING)), 3);
		await desk.write(otherRound(WAITING));
	},
	'between the two sounds, the user changes an answer and saves': async (desk) => {
		await desk.write(WAITING, TO_WAKE);
		await desk.write(answer(WAITING));
	},
	'between the two sounds, only the first line changes': async (desk) => {
		await desk.write(WAITING, TO_WAKE);
		await desk.write(firstLine(WAITING));
	},
	'after the signal, the user changes the heading': async (desk) => {
		await desk.write(WAITING);
		await desk.write(WAITING.replace(HEADING, '# Round one'));
	},
	'the user deletes the line of the done box after the wake-up sound': async (desk) => {
		await desk.write(WAITING, TO_WAKE);
		await desk.write(WAITING.replace(/^- \[ \] done.*\n/m, ''));
	},
	'the file has Windows line ends and a code block before the done box': (desk) =>
		desk.write(WAITING.replace('- [ ] done', '```\n# code\n```\n\n- [ ] done').replaceAll('\n', '\r\n')),
	'the heading is the first line of the file': (desk) => desk.write(WAITING.replace('> waiting\n\n', '')),
	'a file without a done box is written': (desk) => desk.write(`${HEADING}\n\n- [ ] yes\n`),
	'a file without a heading is written': (desk) => desk.write(WAITING.replace(HEADING, '')),
	'the user answers in the last second, before the change is reported': async (desk) => {
		await desk.write(WAITING, TO_SIGNAL);
		desk.text = tick(WAITING);
		await desk.clock.pass(30);
	},
	'another round is written in the last second, before the change is reported': async (desk) => {
		await desk.write(WAITING, TO_SIGNAL);
		desk.text = otherRound(WAITING);
		await desk.clock.pass(30);
	},
	'another program holds the file when it is written': async (desk) => {
		desk.isHeld = true;
		await desk.write(WAITING, 3);
		desk.isHeld = false;
		await desk.clock.pass(30);
	},
	'the file is empty for a moment when the signal is due': async (desk) => {
		await desk.write(WAITING, TO_SIGNAL);
		desk.text = '';
		await desk.clock.pass(1);
		desk.text = WAITING;
		await desk.clock.pass(30);
	},
	'after the signal, a space is added behind the heading': async (desk) => {
		await desk.write(WAITING);
		await desk.write(WAITING.replace(HEADING, `${HEADING} `));
	},
	'VS Code starts with an answered round, and the user empties the done box': async (desk) => {
		desk.text = tick(WAITING);
		await desk.start();
		await desk.write(WAITING);
	},
};

/** Where a question can wait, as the examples say it. */
const ELSEWHERE: Record<string, (made: Projects) => Promise<void>> = {
	'outside the opened folders, on a tab': async (made) => {
		made.tabs.push(made.write('Shop', WAITING));
		await made.look();
	},
	'outside, not on a tab, seen before': async (made) => {
		const file = made.write('Shop', WAITING);
		made.tabs.push(file);
		await made.look();
		// VS Code starts again, and the tab is closed.
		made.forgetSounds();
		made.start();
		made.tabs.length = 0;
		made.write('Shop', otherRound(WAITING));
		await made.look();
	},
	'outside, never seen, in a project of Claude Code': async (made) => {
		made.list(['Shop']);
		made.write('Shop', WAITING);
		await made.look();
	},
	'outside, never seen, in no project of Claude Code': async (made) => {
		made.list(['Other']);
		made.write('Shop', WAITING);
		await made.look();
	},
	'in an opened folder, on a tab and in a project of Claude Code': async (made) => {
		made.list(['Shop']);
		made.opened.push('Shop');
		const file = made.write('Shop', WAITING);
		made.tabs.push(file);
		made.report(file);
		await made.look();
	},
	'a project of Claude Code on a network share': async (made) => {
		made.listPaths({ '//server/share/Shop': true });
		await made.look();
	},
	'a project that the user has not trusted in Claude Code': async (made) => {
		made.listPaths({ [made.folderOf('Shop')]: false });
		made.write('Shop', WAITING);
		await made.look();
	},
	'the list of Claude Code is broken, the file is on a tab': async (made) => {
		made.breakList();
		made.tabs.push(made.write('Shop', WAITING));
		await made.look();
	},
	'a seen file whose folder is gone': async (made) => {
		const file = made.write('Shop', WAITING);
		made.tabs.push(file);
		await made.look();
		made.tabs.length = 0;
		made.forgetSounds();
		made.remove('Shop');
		made.start();
		await made.look();
		// Forgotten: the same folder, made again, is not looked into.
		made.write('Shop', otherRound(WAITING));
		await made.look();
	},
	'outside, the sound is off for the user': async (made) => {
		made.userSound = 'off';
		made.tabs.push(made.write('Shop', WAITING));
		await made.look();
	},
	'a project joins the list while VS Code runs, then its first question comes': async (made) => {
		made.list([]);
		await made.look();
		made.list(['Shop']);
		made.write('Shop', WAITING);
		await made.look();
	},
	'the .doc folder comes later, together with the first question': async (made) => {
		made.list(['Shop']);
		await made.look();
		made.write('Shop', WAITING, '.doc');
		await made.look();
	},
	'the list of Claude Code breaks while VS Code runs, then a listed project gets a question': async (made) => {
		made.list(['Shop']);
		await made.look();
		made.breakList();
		made.write('Shop', WAITING);
		await made.look();
	},
	'a project stands in the list twice, with other letters': async (made) => {
		const folder = made.folderOf('Shop');
		made.listPaths({ [folder]: true, [folder.toUpperCase()]: true });
		made.write('Shop', WAITING);
		await made.look();
	},
	'in the folder that the user has set, in a listed project': async (made) => {
		made.userFolder = 'notes';
		made.list(['Shop']);
		made.write('Shop', WAITING, 'notes');
		await made.look();
	},
	'an answered file is found later, then the user empties the done box': async (made) => {
		await made.look();
		made.tabs.push(made.write('Shop', tick(WAITING)));
		await made.look();
		made.write('Shop', WAITING);
		await made.look();
	},
	'the user has off, the project twice, and a second window is open': async (made) => {
		made.userSound = 'off';
		made.projectSound = 'twice';
		made.tabs.push(made.write('Shop', WAITING));
		// The second window does not have the project open, and is the first to see the round.
		await made.look();
		made.opened.push('Shop');
		made.start();
		made.report(made.tabs[0]!);
		await made.look();
	},
};

const BEFORE: Record<string, (desk: Desk) => Promise<void> | void> = {
	'a round without a sound waits': (desk) => {
		desk.text = WAITING;
	},
	'the waiting round had its signal before': async (desk) => {
		await desk.write(WAITING);
		desk.closeWindows();
		desk.heard.length = 0;
	},
	'the round is already answered': (desk) => {
		desk.text = tick(WAITING);
	},
};

let desk: Desk | undefined;
const at = () => (desk ??= new Desk());
let letGoAt = 0;

let several: Projects | undefined;

let computer: Computer | undefined;
const here = () => (computer ??= new Computer());

vi.setConfig({ testTimeout: 60_000 });

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	AfterEachScenario(() => {
		computer?.close();
		computer = undefined;
		desk?.close();
		several?.close();
		several = undefined;
		desk = undefined;
	});

	defineSteps(({ Given, When, Then, And }) => {
		for (const Step of [Given, And]) {
			Step('the user has set the file {string} as the signal', (_ctx, name: string) => {
				here().files.signal = here().soundFile(name);
			});
			Step('the user has set the file {string} as the wake-up sound', (_ctx, name: string) => {
				here().files.wake = here().soundFile(name);
			});
		}
		Given('VS Code runs {string}', (_ctx, where: string) => {
			here().system = { ...here().system, ...WHERE[where]! };
		});
		for (const Step of [When, And]) {
			Step('the signal is played', () => here().play('signal'));
			Step('the wake-up sound is played', () => here().play('wake'));
		}
		Then('the user hears {string}', (_ctx, heard: string) => {
			expect(computer ? computer.heard : at().said).toBe(heard);
		});
		Given('the setting "sound" is {string}', (_ctx, sound: string) => {
			at().sound = sound;
		});
		And('the setting "signal" is {string} for the user and {string} for the project', (_ctx, user: string, project: string) => {
			// As VS Code does it: the value of a project counts only when the scope allows one.
			const { contributes } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
			const setting = contributes.configuration.properties['graspmark.questions.signal'];
			const values = [setting.scope === 'application' ? '-' : project, user, setting.default];
			at().signal = values.find((value) => value !== '-');
		});
		Given('the question file is {string}', (_ctx, name: string) => {
			here().questionFile = `C:\\Work\\${name}`;
		});
		Given('the question file has a name of 70 letters "a"', () => {
			here().questionFile = `C:\\Work\\${'a'.repeat(70)}-dialogue.md`;
		});
		And('the setting "voiceVolume" is {string}', (_ctx, volume: string) => {
			here().volume = /^-?\d+$/.test(volume) ? Number(volume) : volume;
		});
		And('no voice can speak', () => {
			here().hasVoice = false;
		});
		When('the signal for its questions is given', () => here().giveSignal());
		Then('the voice says 60 letters "a" and the number 1', () => {
			expect(here().heard).toBe(`Ring01.wav, voice: ${'a'.repeat(60)} 1`);
		});
		Given('the setting "sound" is {string} for the user and {string} for the project', (_ctx, _user: string, project: string) => {
			// VS Code gives the bell the value for the folder. The scope in `package.json` is checked beside these rules.
			at().sound = project;
		});
		When('{string}', (_ctx, what: string) => HAPPENS[what]!(at()));
		When('a new question file is written with an empty done box', () => at().write(WAITING));
		// Time passes in the next step.
		And('a new question file is written with an empty done box', () => at().write(WAITING, 0));
		And('the memory cannot be written', () => {
			// A file stands where the folder would be made.
			writeFileSync(at().memoryFolder, '');
		});
		And('two windows that have opened its folder with {string} letters', (_ctx, letters: string) => {
			at().open();
			at().open(letters === 'other' ? at().file.replace('Shop', 'shop') : at().file);
		});
		And('{string}', (_ctx, before: string) => BEFORE[before]!(at()));
		When('another program holds the file at the moment of the signal, and lets it go {int} seconds later', async (_ctx, seconds: number) => {
			const made = at();
			// The wake-up sound comes after one second, the signal 12 seconds later.
			await made.clock.pass(12);
			made.isHeld = true;
			await made.clock.pass(seconds);
			made.isHeld = false;
			letGoAt = made.clock.now;
			await made.clock.pass(30);
		});
		When('VS Code starts', () => at().start());
		When('a heading comes back after another round', async () => {
			await at().write(WAITING);
			await at().write(otherRound(WAITING));
			await at().write(WAITING);
		});

		for (const [given, then, which] of [
			['VS Code runs with a question file of another folder on a tab', 'the file on the tab is remembered', 'tab'],
			[
				'VS Code starts again, and a question file is on a tab that is not loaded',
				'the file of the restored tab is remembered',
				'restored',
			],
			[
				'VS Code runs, and a question file waits in a project of Claude Code',
				'the file of the listed project is remembered',
				'listed',
			],
		] as const) {
			let outside: boolean | undefined;
			Given(given, () => {
				outside = readWindowObservations().outsideBells?.[which];
			});
			Then(then, () => {
				expect(outside).toBe(true);
			});
		}
		When('a question waits {string}', (_ctx, where: string) => ELSEWHERE[where]!((several = new Projects())));
		Then('the user of several projects hears {string}', (_ctx, heard: string) => {
			expect(several!.said).toBe(heard);
		});

		// What happened in the real VS Code, see `ringForQuestions`.
		let bells: { waiting: boolean; written: boolean } | undefined;
		Given('VS Code runs with the installed package', () => {
			bells = readWindowObservations().questionBells;
		});
		When('a program writes a question file that Git ignores', () => {
			expect(bells, 'observation of the bells').toBeDefined();
		});
		Then('the round of that file is in the memory', () => {
			expect(bells!.written).toBe(true);
		});
		Given('a question file waits in a folder that {string} hides', (_ctx, _setting: string) => {
			bells = undefined;
		});
		When('VS Code starts with the installed package', () => {
			bells = readWindowObservations().questionBells;
		});
		Then('the round of the hidden file is in the memory', () => {
			expect(bells!.waiting).toBe(true);
		});
		When('the window is loaded again after the wake-up sound', async () => {
			const made = at();
			await made.clock.pass(TO_WAKE);
			made.closeWindows();
			await made.start();
		});
		When('the user sets {string} to {string} and changes an answer', async (_ctx, _name: string, sound: string) => {
			const made = at();
			await made.clock.pass(30);
			made.sound = sound;
			await made.write(answer(WAITING));
		});
		When('{string} with an empty done box is written', async (_ctx, name: string) => {
			const made = at();
			made.file = `C:\\Shop\\${name.replaceAll('/', '\\')}`;
			await made.write(WAITING);
		});
		Then('the user hears the sounds of Windows {string}', (_ctx, heard: string) => {
			expect(at().files).toBe(heard);
		});
		Then('the user hears the signal once', () => {
			expect(at().heard.filter(({ place }) => place === 'signal')).toHaveLength(1);
		});
		And('the signal came after the file was let go', () => {
			expect(at().heard.at(-1)!.at).toBeGreaterThanOrEqual(letGoAt);
		});
		And('no other sound was opened', () => {
			expect(here().happened.filter((line) => line.startsWith('refused '))).toEqual([]);
		});
	});

	registerAllScenarios(feature, Rule);
});
