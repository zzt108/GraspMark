import { existsSync, mkdirSync, promises, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { beforeAll, expect, vi } from 'vitest';
import { finishAnswer, handOverAnswer, placeAnswer, progressAnswer, takeAnswer } from '../../../src/bridge/answers';
import { checkDiagrams } from '../../../src/bridge/diagrams/checkFile';
import type { Told } from '../../../src/bridge/elsewhere';
import type { Finished } from '../../../src/bridge/finish';
import type { HandedOver } from '../../../src/bridge/handOver';
import { Refusal } from '../../../src/bridge/outside';
import type { Placed } from '../../../src/bridge/place';
import type { Progress, Recorded } from '../../../src/bridge/progress';
import type { Taken } from '../../../src/bridge/take';
import { runWait } from '../../../src/bridge/wait';
import { windowsOf } from '../../../src/bridge/windows';
import { keepBridgeCopy } from '../../../src/bridgeCopy';
import { QuestionBell } from '../../../src/questionBell';
import { PROTOCOL, type WindowFile } from '../../../src/bridgeMessages';
import { pathForm } from '../../../src/questionPlaces';
import { type Sounds, soundsOf } from '../../../src/questionSound';
import { giveSounds, playPlace } from '../../../src/soundSettings';
import { PAUSED, withStateLine } from '../../../src/stateLine';
import { readRecord, type WorkRecord } from '../../../src/workRecord';
import { registerAllScenarios } from '../../support/allScenarios';
import { BridgeClient } from '../../support/bridgeClient';
import { BridgeOnDisk, HOUR_MS, READ, roundText, WAITING } from '../../support/bridgeOnDisk';
import { bridgeText, checkEdit, editInput, ENGINE_FILES, runIn, VERSION, writeBridge, writeEngine, writePackage } from '../../support/bridgeProgram';
import { block, ENDLESS } from '../../support/diagramTexts';
import { ask, endedProcess, FalseWindow, type Got, rightHeaders, StrangeWindow, SYSTEM_PROCESS } from '../../support/falseWindow';
import { readWindowObservations } from '../../support/observed';
import { placeAtOnce } from '../../support/twoBridges';
import { partsOf, Waiting } from '../../support/waiting';
import type { PageOpened, TabsInGroups } from '../../window/observations';

const feature = await loadFeature('features/Bridge.feature');

const OLD_STATE = '> ✅ **ANSWERS READ.** Claude works on them.\n\n';
const HEADING = '# PR 25, round 3: the manual check';
const DONE_BOX = '- [ ] **Paused** / **Done, sent** <!-- graspmark:send -->\n';
const CHECKED_STEP = `## 1. The sound

**Do:** save a new round of questions.

**You should see:** nothing new. You hear one sound. <!-- graspmark:expect -->

- [x] Checked by Claude: one sound started. <!-- graspmark:checked -->
- [ ] OK <!-- graspmark:ok -->
- [ ] Something else <!-- graspmark:other -->

Remark:
`;
const OTHER_BOX = '- [ ] Something else <!-- graspmark:other -->\n';
const BOTH_BOXES = `- [ ] OK <!-- graspmark:ok -->\n${OTHER_BOX}`;
const LABEL = '**You should see:**';
const EXPECTED = `${LABEL} the text is easy to read. <!-- graspmark:expect -->`;
const OPEN_STEP = `## 2. The button

**Do:** switch to a dark theme.

${EXPECTED}

${BOTH_BOXES}
Remark:
`;
const HUNGARIAN_STEP = `## 2. A gomb

**Teendő:** válts sötét témára.

**Ezt kell látnod:** a szöveg jól olvasható. <!-- graspmark:expect -->

- [ ] Rendben <!-- graspmark:ok -->
- [ ] Valami más <!-- graspmark:other -->

Megjegyzés:
`;
const TEXT = [HEADING, CHECKED_STEP, OPEN_STEP, DONE_BOX].join('\n\n');
const CORRECT = OLD_STATE + TEXT;

/** The correct file with one part changed. A part that is not there exactly once would make the example worthless. */
function changed(part: string, by: string, text = CORRECT): string {
	expect(text.split(part)).toHaveLength(2);
	return text.replace(part, () => by);
}

const changedStep = (part: string, by: string, step = OPEN_STEP) => changed(step, changed(part, by, step));

const FILES: Record<string, () => string> = {
	'a correct file': () => CORRECT,
	'a correct file without a state line': () => TEXT,
	'a correct file with another quote as its first line': () => `> You wrote: ⏳ is a sign.\n\n${TEXT}`,
	'a correct file with Hungarian steps': () => changed(OPEN_STEP, HUNGARIAN_STEP),
	'a correct file without steps': () => changed(CHECKED_STEP, '', changed(OPEN_STEP, '- [ ] yes\n')),
	'a round that was already answered': () => CORRECT,
	'a file with a ticked done box': () => changed(DONE_BOX, DONE_BOX.replace('[ ]', '[x]')),
	'a file without a heading': () => changed(HEADING, 'The manual check'),
	'a file with the heading "# PR 25: approval"': () => changed(HEADING, '# PR 25: approval'),
	'a file without a done box': () => changed(DONE_BOX, ''),
	'a file with text behind the done box': () => changed(DONE_BOX, `${DONE_BOX}\nThank you!\n`),
	'a step without "Something else"': () => changedStep(OTHER_BOX, ''),
	'a step without the sign "expect"': () => changedStep(' <!-- graspmark:expect -->', ''),
	'a step with two signs "expect"': () => changedStep(EXPECTED, `${EXPECTED}\n\n${EXPECTED}`),
	'a step with the sign "expect" behind a label without a text': () =>
		changedStep(EXPECTED, `${LABEL} <!-- graspmark:expect -->\n\nThe text is easy to read.`),
	'a step with only the sign "expect"': () => changedStep(BOTH_BOXES, ''),
	'a step with its signs outside of tick boxes': () =>
		changedStep(BOTH_BOXES, BOTH_BOXES.replaceAll('- [ ] ', '- ')),
	'a step checked by Claude without the sign "expect"': () =>
		changedStep(' <!-- graspmark:expect -->', '', CHECKED_STEP),
};

const WRONG_DIAGRAM = block('@startuml', 'A -> B: Hi', 'this is no plantuml', '@enduml');
const DIAGRAMS: Record<string, string> = {
	'a wrong diagram': WRONG_DIAGRAM,
	'two wrong diagrams': `${WRONG_DIAGRAM}\n${WRONG_DIAGRAM}`,
	'a wrong diagram inside a longer code block': `\`\`\`\`text\n${WRONG_DIAGRAM}\`\`\`\`\n`,
	'a wrong block with the language mermaid': WRONG_DIAGRAM.replace('plantuml', 'mermaid'),
	'a diagram that never ends': block(...ENDLESS),
	'a diagram that never ends, and another one': `${block(...ENDLESS)}\n${WRONG_DIAGRAM}`,
};
/** What Claude Code has written into `spec.md` or `main.ts`. A file that was deleted has no text. */
const WITH_C4 = block('@startuml', '!include <C4/C4_Container>', 'A -> B', '@enduml');
const EDITED: Record<string, string | undefined> = {
	'with a correct diagram': block('@startuml', 'A -> B: Hi', '@enduml'),
	'with a wrong diagram': WRONG_DIAGRAM,
	'with old syntax': block('@startuml', 'start', '#FFE08A:text;', 'stop', '@enduml'),
	'with the library C4': WITH_C4,
	'with C4, then a wrong one': WITH_C4 + WRONG_DIAGRAM,
	'with a web address': block('@startuml', '!include https://example.com/a.puml', 'A -> B', '@enduml'),
	'with a missing file': block('@startuml', '!include missing.puml', 'A -> B', '@enduml'),
	'without a diagram': '# The specification\n',
	'that was deleted meanwhile': undefined,
};
/** A name from the list, or the source as the table has it. */
const diagramOf = (name: string) => DIAGRAMS[name] ?? block(...name.split('\\n'));

const PLACES: Record<string, (text: string) => string> = {
	'in the place of the old one': (text) => changed(OLD_STATE, WAITING, text),
	'in front of its text': (text) => WAITING + text,
};

/** A round that Claude has written. "In front" and "in the place" are as in `PLACES`. */
const FIRST_LINES: Record<string, string> = {
	'a state line': WAITING,
	'the heading': '',
	'another quote': '> You wrote: ⏳ is a sign.\n\n',
};
const WITH_READ: Record<string, (text: string) => string> = {
	'in the place of the old one': (text) => changed(WAITING, READ, text),
	'in front of its text': (text) => READ + text,
};

const threeSteps = (heading: string) => {
	const steps = [1, 2, 3].map((number) => changed('2. The button', `${number}. The button`, OPEN_STEP));
	return [heading, ...steps, DONE_BOX].join('\n\n');
};

/** "none" stands for a work without a pull request. */
const prOf = (pr: string) => (pr === 'none' ? undefined : Number(pr));

const DEEDS: Record<string, (disk: BridgeOnDisk, file: string) => void | Promise<void>> = {
	'has ticked an answer and not sent it': (disk, file) => {
		disk.send(file);
		disk.pauseAnswer(file);
	},
	'has sent the answers': (disk, file) => disk.send(file),
	"has corrected and sent an answer after Claude's take": async (disk, file) => {
		disk.send(file);
		await disk.read(file);
		disk.send(file, 'no');
	},
	"has emptied the done box after Claude's take": async (disk, file) => {
		disk.send(file);
		await disk.read(file);
		disk.pauseAnswer(file);
	},
};

const COPY_VERSION = '0.5.10';
const COPIED_FILES = ['bridge.LICENSE.txt', 'bridge.js', ...ENGINE_FILES, 'package.json'].sort();
/** What the home folder has as its copy of the bridge. */
const COPIES: Record<string, () => string> = {
	'the bridge of Graspmark 0.5.10': () => bridgeText(COPY_VERSION),
	'a copy of version 0.5.9': () => bridgeText('0.5.9'),
	'a copy of version 0.5.10 with other bytes': () => `${bridgeText(COPY_VERSION)}// other\n`,
	'a copy of version 0.5.10': () => bridgeText(COPY_VERSION),
	'a copy of version 0.5.11': () => bridgeText('0.5.11'),
	'a copy of version 0.6.0': () => bridgeText('0.6.0'),
	'a copy of version 1.0.0': () => bridgeText('1.0.0'),
	'a copy without a readable version': () => '// a bridge\n',
};

/** What beside a copy stands for the engine of another version. */
const OTHER_ENGINE = 'another engine\n';

/** The number of a process that is in this state. */
const PROCESSES: Record<string, () => number> = {
	'has ended': endedProcess,
	runs: () => process.pid,
	'runs and belongs to an administrator': () => SYSTEM_PROCESS,
};

/** The headers of a program that asks a window for something. */
const SENDERS: Record<string, (token: string) => Record<string, string>> = {
	'the key': rightHeaders,
	'no key': () => ({ 'Content-Type': 'application/json' }),
	'a wrong key': (token) => rightHeaders(token.replace(/./g, (sign) => (sign === '0' ? '1' : '0'))),
	'the key without its last sign': (token) => rightHeaders(token.slice(0, -1)),
	'the key and the "Origin" of a web page': (token) => ({ ...rightHeaders(token), Origin: 'https://example.com' }),
	'the key and an empty "Origin"': (token) => ({ ...rightHeaders(token), Origin: '' }),
	'the key and the "Host" "example.com"': (token) => ({ ...rightHeaders(token), Host: 'example.com' }),
	'the key and the "Host" "localhost"': (token) => ({ ...rightHeaders(token), Host: 'localhost' }),
};

// `{any}` stands for a number that comes from a table without quotation marks.
// Else the first step that needs the program also has to build it, and a busy computer takes too long for that.
beforeAll(() => void bridgeText());

describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	let text: string;
	let reasons: string[];
	/** What the bridge says when Claude hands a round over. */
	let handed: HandedOver;
	/** The windows that really listen, by their numbers. */
	let windows: Map<number, FalseWindow>;
	let strange: StrangeWindow | undefined;
	/** What a real VS Code did with a question file while the user typed. */
	let inVsCode: PageOpened;
	let tabs: TabsInGroups;
	let disk: BridgeOnDisk;
	let placed: Placed;
	/** The number of the file that each of two bridges got, for each project. */
	let together: number[][];
	/** The last command that the bridge has named for Claude. */
	let command: string;
	let waiting: Waiting;
	let firstWaiting: Waiting | undefined;
	/** What the file held when the user had sent the answers. */
	let sent: string;
	let taken: Taken & { is: 'taken' };
	let ended: { code: number | null; out: string };
	/** What the bridge says when Claude finishes the work or needs the user in another place, or why it refuses. */
	let answered: Finished | Told | Error | undefined;
	/** What the bridge says when Claude tells where a work stands. */
	let recorded: Recorded | undefined;
	let answerText = '';
	/** What file 1 held before that, or what the user has saved meanwhile. */
	let kept: string;
	let bell: QuestionBell | undefined;
	let signals: number;
	let sounds: Sounds;
	/** The setting "signal", and what a false player has played. */
	let spoken: string;
	let played: string[];
	/** The file that Claude Code has written, and what the check after that has given. */
	let edited: string;
	let hook: ReturnType<typeof checkEdit>;
	let window: FalseWindow | undefined;
	/** What the file of the window holds, or held before it closed. */
	let held: WindowFile;
	let got: Got;
	/** What a reader of the copy has found meanwhile. */
	let looks: string[];
	/** What Graspmark has asked the system for when the window opened. */
	let rights: { folder: unknown[][]; file: unknown[][] };

	BeforeEachScenario(() => {
		disk = new BridgeOnDisk();
		bell = undefined;
		sounds = 'once';
		windows = new Map();
		strange = undefined;
	});
	AfterEachScenario(() => {
		vi.restoreAllMocks();
		window?.end();
		window = undefined;
		for (const one of windows.values()) one.end();
		strange?.end();
		disk.close();
	});

	const place = async (work: string, asked: Omit<Parameters<BridgeOnDisk['place']>[0], 'work'> = {}): Promise<void> => {
		placed = await disk.place({ work, ...asked });
	};

	/** Claude asks for a round, writes it and hands it over. It gives the path of the file. */
	const handOverNext = async (work: string, asked: Parameters<typeof place>[1] = {}): Promise<string> => {
		await place(work, asked);
		if (placed.is !== 'free') throw new Error(`The bridge gives no file: ${placed.is}`);
		expect(await disk.handOver(placed.file, roundText(`${placed.heading}the questions`))).toEqual([]);
		return placed.file;
	};
	const answerAndRead = async (file: string) => {
		disk.send(file);
		await disk.read(file);
	};
	const runsIn = async (work: string, number: number, pr?: number) => {
		expect(await handOverNext(work, { pr, isNew: true })).toBe(disk.path(number));
	};
	const finishRounds = async (count: number, work: string, pr?: number) => {
		for (let round = 1; round <= count; round++) await answerAndRead(await handOverNext(work, { pr }));
	};
	const commandIn = (answer: Placed | Taken | Finished | Told): string => {
		if (!('next' in answer) || answer.next !== 'wait') throw new Error('The answer names no command.');
		return answer.command;
	};
	/** The first round, in file 1. */
	const handOverFirst = async () => {
		await handOverNext('Guided tests', { pr: 25 });
		await place('Guided tests');
		command = commandIn(placed);
	};
	const takeAnswers = async () => {
		sent = disk.text(1);
		taken = await disk.read(disk.path(1));
		command = commandIn(taken);
	};
	const startWaiting = async () => {
		waiting = new Waiting(command, disk.outside);
		await waiting.pass(0);
	};
	const finishWork = async (asked: Parameters<BridgeOnDisk['finish']>[1]) => {
		kept = disk.text(1);
		answered = await disk.finish(disk.path(1), asked).catch((error: Error) => error);
		if (answered && 'next' in answered && answered.next === 'wait') command = commandIn(answered);
	};
	/** Claude tells where a work stands. A refusal is kept as an answer. */
	const tell = async (told: Omit<Partial<Progress>, 'folder'>) => {
		recorded = undefined;
		answered = undefined;
		const answer = await disk.progress({ work: 'Guided tests', ...told }).catch((error: Error) => error);
		if (answer instanceof Error) answered = answer;
		else recorded = answer;
	};
	const theRecord = (): WorkRecord => {
		const [only, ...others] = disk.records();
		expect(others).toEqual([]);
		const read = readRecord(only!.text);
		if (read.is !== 'whole') throw new Error(`The record is ${read.is}.`);
		return read.record;
	};
	const taskFile = (path: string) => {
		const file = disk.path(path);
		if (path !== 'missing.md') disk.write(path, '- [ ] **1. The first task.**\n');
		return file;
	};
	const needUser = async (where: string, task: string) => {
		kept = disk.text(1);
		const lines = (text: string) => text.replaceAll('\\n', '\n');
		answered = await disk.elsewhere(disk.path(1), { where: lines(where), task: lines(task) }).catch((error: Error) => error);
		if (answered && 'next' in answered && answered.next === 'wait') command = commandIn(answered);
	};
	const edit = (part: string, by: string) => disk.write(1, changed(part, by, disk.text(1)));
	/** What happens while the command runs. */
	const EVENTS: Record<string, () => unknown> = {
		'nothing new': () => undefined,
		'the user sends the answers': () => disk.send(disk.path(1)),
		'the user ticks the done box, and the file cannot be saved': () => undefined,
		'the user ticks an answer and not the done box': () => edit('- [ ] yes', '- [x] yes'),
		'the user adds spaces at the end of the heading, and sends the answers': () => {
			edit('the questions\n', 'the questions  \n');
			disk.send(disk.path(1));
		},
		'the file is empty for 2 seconds, and then the user sends the answers': async () => {
			const before = disk.text(1);
			disk.write(1, '');
			await waiting.pass(2);
			disk.write(1, before);
			disk.send(disk.path(1));
		},
		'only the first line changes': () => edit('**ANSWERS READ.**', '**WAITING FOR YOU ELSEWHERE: the terminal.**'),
		'the user corrects an answer and sends it': () => disk.send(disk.path(1), 'no'),
		'the user empties the done box': () => disk.pauseAnswer(disk.path(1)),
		'the user pauses in Graspmark': () => {
			disk.pauseAnswer(disk.path(1));
			disk.write(1, withStateLine(disk.text(1), PAUSED));
		},
		'the user ticks the done box again and changes nothing': () => {
			edit('- [ ] **Paused**', '- [x] **Paused**');
			expect(disk.text(1)).toBe(READ + changed(WAITING, '', sent));
		},
		'the file is empty for 1 second and comes back': async () => {
			const before = disk.text(1);
			disk.write(1, '');
			await waiting.pass(1);
			disk.write(1, before);
		},
		'Claude writes a new round and does not hand it over': async () => {
			await place('Guided tests');
			if (placed.is !== 'free') throw new Error(`The bridge gives no file: ${placed.is}`);
			disk.write(1, roundText(`${placed.heading}more questions`));
		},
		'Claude finishes the work': async () => {
			expect(await disk.finish(disk.path(1))).toMatchObject({ is: 'finished' });
		},
		'Claude reads the answers again': () => takeAnswers(),
		'Claude hands over the next round': () => handOverNext('Guided tests', { pr: 25 }),
		'the user deletes the line of the done box': () => edit('- [x] **Paused** / **Done, sent** <!-- graspmark:send -->\n', ''),
		'another program writes a round of its own': () => disk.write(1, roundText('# Icons, round 1: the colours')),
	};
	/** The part of Graspmark that watches file 1 for new questions. */
	const startBell = () => {
		signals = 0;
		bell = new QuestionBell({
			file: disk.path(1),
			read: async () => disk.text(1),
			memory: { has: async () => false, add: async () => 'added' },
			wait: async () => undefined,
			sounds: () => sounds,
			play: async () => void signals++,
		});
	};
	const lowerFile = (number: number) =>
		placed.is === 'free' && placed.lower.find(({ file }) => file === disk.path(number));

	defineSteps(({ Given, When, Then, And }) => {
		/** A step that prepares an example, or that is its event. */
		const step: typeof And = (...definition: Parameters<typeof And>) => {
			for (const keyword of [Given, When, And]) keyword(...definition);
		};

		Given('Claude has written {string}', async (_ctx, file: string) => {
			await finishRounds(2, 'Guided tests', 25);
			await place('Guided tests', { pr: 25 });
			disk.write(1, FILES[file]!());
			if (file === 'a round that was already answered') {
				await disk.handOverAsItIs(disk.path(1));
				await answerAndRead(disk.path(1));
			}
			text = disk.text(1);
			disk.falseWindows.pages.length = 0;
		});
		When('Claude hands the file to the bridge', async () => {
			handed = await disk.handOverAsItIs(disk.path(1));
		});
		Then('the bridge accepts the file', () => {
			expect(handed).toMatchObject({ is: 'opened', file: disk.path(1), round: 3 });
			expect(disk.falseWindows.pages).toEqual([disk.path(1)]);
		});
		And('the file has a new state line, {string}', (_ctx, place: string) => {
			expect(disk.text(1)).toBe(PLACES[place]!(text));
		});
		Then('the bridge refuses the file, and its only reason says {string}', (_ctx, reason: string) => {
			expect(handed).toEqual({ is: 'refused', file: disk.path(1), reasons: [expect.any(String)] });
			// The reasons name a sign as it is written in the file.
			expect((handed as HandedOver & { is: 'refused' }).reasons[0]!.replace(/<!-- (.*?) -->/g, '$1')).toContain(reason);
			expect(disk.text(1)).toBe(text);
			expect(disk.falseWindows.pages).toEqual([]);
		});

		Given('Claude has written a question file with {string}', async (_ctx, diagram: string) => {
			await place('Guided tests', { isNew: true });
			if (placed.is !== 'free') throw new Error(`The bridge gives no file: ${placed.is}`);
			text = `${placed.heading}the diagram\n${'\n'.repeat(8)}${diagramOf(diagram)}\n${DONE_BOX}`;
			disk.write(1, text);
			const { program } = disk.outside;
			writeBridge(program);
			writeEngine(program);
			// A computer under load needs its time for the start of the engine. Only the diagram that never ends uses it up.
			const limits = { diagramMs: diagram.includes('never ends') ? 1000 : 30_000, fileMs: 30_000, memoryMb: 1024 };
			disk.check = (file, content) => checkDiagrams(file, content, { program, version: VERSION }, limits);
		});
		And('the engine that checks the diagrams is missing', () => rmSync(join(disk.home, 'diagramEngine.js')));
		const isAccepted = () => {
			expect(handed).toMatchObject({ is: 'opened', file: disk.path(1), round: 1 });
			expect(disk.falseWindows.pages).toEqual([disk.path(1)]);
		};
		/** Each reason begins with one of these texts. */
		const isRefused = (...beginnings: string[]) => {
			if (handed.is !== 'refused') throw new Error(`The bridge has not refused the file: ${handed.is}`);
			expect(handed.reasons.map((reason, index) => reason.slice(0, beginnings[index]?.length))).toEqual(beginnings);
			expect(disk.text(1)).toBe(text);
			expect(disk.falseWindows.pages).toEqual([]);
		};
		Then('the answer of the bridge is {string}', (_ctx, answer: string) => {
			if (answer === 'accepted') isAccepted();
			else isRefused(answer.replace('refused: ', ''));
			expect(handed).not.toHaveProperty('notChecked');
		});
		Given('the project has {string}', (_ctx, file: string) => {
			const [name, what] = [file.slice(0, 7), file.slice(8)];
			expect(Object.keys(EDITED)).toContain(what);
			edited = disk.path(name);
			if (EDITED[what] !== undefined) disk.write(name, EDITED[what]);
			writeBridge(disk.outside.program);
			writeEngine(disk.outside.program);
		});
		When('Claude Code starts the check for this file', () => {
			hook = checkEdit(disk.outside.program, editInput(edited));
		});
		Then('Claude gets {string}', (_ctx, message: string) => {
			if (message === 'nothing') return expect(hook).toEqual({ code: 0, stdout: '', stderr: '' });
			const isOld = message.endsWith('with the new form of the code');
			const text = disk.text(basename(edited));
			const wrongLine = text.split('\n').indexOf('this is no plantuml') + 1;
			const ofWrong = text.includes('missing.puml') ? 'Line 3: cannot include missing.puml' : `Line ${wrongLine}: ${SYNTAX_ERROR}`;
			const fault = isOld ? 'Line 4: This syntax is deprecated and the color is ignored' : ofWrong;
			const [first, second, ...rest] = hook.stderr.split('\n');
			expect({ code: hook.code, stdout: hook.stdout, rest }).toEqual({ code: 2, stdout: '', rest: [''] });
			expect(first).toContain(edited);
			expect(second!.startsWith(fault), second).toBe(true);
			if (isOld) expect(second).toContain("write ':text; <<#FFE08A>>' instead of '#FFE08A:text;'");
		});
		const SYNTAX_ERROR = 'Syntax Error? (Assumed diagram type: sequence)';
		Then('the bridge refuses the file with two reasons, one for each diagram', () => {
			isRefused(`Line 13: ${SYNTAX_ERROR}`, `Line 20: ${SYNTAX_ERROR}`);
		});
		Then('the bridge refuses the file, and says which diagram was not checked', () => {
			isRefused('Line 11: PlantUML did not finish in 10 seconds');
			expect(handOverAnswer(handed)).toContain('\nThe diagram in line 23 was not checked: The check stopped at a diagram before this one.\n');
		});
		Then('the bridge accepts the file, and says that the diagrams were not checked', () => {
			isAccepted();
			expect(handOverAnswer(handed)).toContain('\nThe diagram in line 11 was not checked: The diagram engine could not be loaded.\n');
		});

		Given('Claude has written a round for the project {string}', async (_ctx, project: string) => {
			disk.close();
			disk = new BridgeOnDisk({ project: basename(project) });
			disk.windows = windowsOf(disk.outside);
			await place('Guided tests');
			if (placed.is !== 'free') throw new Error(`The bridge gives no file: ${placed.is}`);
			disk.write(1, roundText(`${placed.heading}the questions`));
		});
		/** `folder` as in the examples, with its own slashes and letters. "C:\Git" stands for the folder of the project. */
		const realFolder = (folder: string) => {
			const path = dirname(disk.project) + folder.slice('C:\\Git'.length);
			return folder[0] + (folder.includes('/') ? path.replaceAll('\\', '/') : path).slice(1);
		};
		const openWindowWith = async (_ctx: unknown, number: number, folder: string) => {
			const opened = new FalseWindow(disk.bridgeFolder);
			windows.set(number, opened);
			opened.folders = () => [realFolder(folder)];
			await opened.start();
			expect(opened.listener).toMatchObject({ isListening: true });
			disk.windows = windowsOf(disk.outside);
		};
		step('window {number} has the folder {string} open', openWindowWith);
		step('window {number} opens with the folder {string}', openWindowWith);
		step('the user has used window {any} last', (_ctx, last: string) => {
			for (const [number, one] of windows) one.lastFocus = () => (number === Number(last) ? 2000 : 1000);
		});
		step('a window does not answer, and its process {string}', async (_ctx, process: string) => {
			strange = await new StrangeWindow({ hello: 'nothing' }).start(disk.bridgeFolder, PROCESSES[process]!());
			if (process === 'has ended') strange.end();
			// Nobody will answer, so the example need not wait for a whole second.
			disk.windows = windowsOf(disk.outside, { answer: 100, page: 100 });
		});
		step('a window has a protocol with a {string} number than the bridge', async (_ctx, number: string) => {
			const protocol = number === 'higher' ? PROTOCOL + 1 : PROTOCOL - 1;
			strange = await new StrangeWindow({ hello: { protocol, folders: [], lastFocus: 0 } }).start(disk.bridgeFolder);
		});
		step('Claude hands the round to the bridge', async () => {
			handed = await disk.handOverAsItIs(disk.path(1));
		});
		Then('the file opens in window {any}, and in no other one', (_ctx, number: string) => {
			expect(handed).toMatchObject({ is: 'opened', file: disk.path(1) });
			const pages = [...windows].map(([one, { asked }]) => [one, asked]);
			const page = `open ${pathForm(disk.path(1))}`;
			expect(pages).toEqual([...windows.keys()].map((one) => [one, one === Number(number) ? [page] : []]));
		});
		const saysNoWindow = () => {
			expect(handed).toMatchObject({ is: 'no window', file: disk.path(1), round: 1 });
			expect(disk.text(1).startsWith(WAITING)).toBe(true);
		};
		Then('the bridge says that no window is open', saysNoWindow);
		Then('the bridge says at once that no window is open', () => {
			saysNoWindow();
			// The clock of the bridge goes on only while it waits.
			expect(disk.hasWaited).toBe(false);
		});
		And('Claude gets the command with which it waits for the user', async () => {
			if (!('next' in handed) || handed.next !== 'wait') throw new Error('The answer names no command.');
			expect(partsOf(handed.command)).toMatchObject({ isAfterPause: false });
			command = handed.command;
			await startWaiting();
			expect(waiting.state).toBe('still waits');
		});
		And('the small file of this window {string}', (_ctx, what: string) => {
			expect(existsSync(strange!.file)).toBe(what === 'stays');
		});
		Then('the file does not open, and the bridge says that {string} needs an update', (_ctx, old: string) => {
			expect(handed).toMatchObject({ is: 'other protocol', update: old });
			expect(strange!.asked).toEqual(['hello']);
		});

		Given('the setting "sound" is {string}, and the setting "signal" is {string}', (_ctx, sound: string, signal: string) => {
			sounds = soundsOf(sound);
			spoken = signal;
		});
		When('Claude asks the window for the {string} sound for {string}', async (_ctx, asked: string, name: string) => {
			played = [];
			const system = {
				platform: 'win32',
				environment: { SystemRoot: 'C:\\Windows' },
				isRemote: false,
				run: async (_program: string, _args: string[], { env }: { env: NodeJS.ProcessEnv }) =>
					void played.push(`${env.USUAL_SOUND}${env.SPOKEN_TEXT ? `, voice: ${env.SPOKEN_TEXT}` : ''}`),
			};
			const read = (setting: string) => (setting === 'signal' ? spoken : '');
			await giveSounds(
				sounds,
				(place) => playPlace(system, read, `C:\\Shop\\${name}`, place, asked === 'signal' ? 'new' : 'finished'),
				async (milliseconds) => void played.push(`${milliseconds / 1000} seconds after its end`),
			);
		});
		Then('the window plays {string}', (_ctx, names: string) => {
			expect(played.join(', ') || 'nothing').toBe(names);
		});

		const tabsOf = (left: string, right: string) => [left, right].map((names) => (names === 'nothing' ? '' : names)) as TabsInGroups;
		Given('the left group has the tabs {string}, and the right group has {string}', (_ctx, left: string, right: string) => {
			tabs = tabsOf(left, right);
		});
		And('the user types in {string}', (_ctx, file: string) => {
			const seen = readWindowObservations().pagesOpened ?? [];
			const found = seen.filter(({ typedIn, before }) => typedIn === file && before.join('|') === tabs.join('|'));
			expect(found, 'the observation with these tabs').toHaveLength(1);
			inVsCode = found[0]!;
			expect(inVsCode.hasFocus, 'VS Code knows that the user is in this window').toBe(true);
		});
		When('Claude hands "questions.md" to the bridge', () => {
			expect(inVsCode).toMatchObject({ file: 'questions.md', answer: { is: 'opened' } });
		});
		Then('the left group has the tabs {string}, and the right group has {string}', (_ctx, left: string, right: string) => {
			expect(inVsCode.after).toEqual(tabsOf(left, right));
		});
		And('every letter is in {string}, and Ctrl+S saves this file', (_ctx, file: string) => {
			const { typedIn, openedText, typedKeys, savedText, activeGroup, group } = inVsCode;
			expect(typedIn).toBe(file);
			expect(savedText.trimEnd()).toBe(openedText + typedKeys);
			expect(activeGroup).toBe(group);
		});

		step('{string}', async (_ctx, what: string) => {
			await EVENTS[what]!();
		});
		step('Claude has handed a round over and has started the command', async () => {
			await handOverFirst();
			await startWaiting();
		});
		step('Claude has read the answers and has started the command again', async () => {
			await handOverFirst();
			disk.send(disk.path(1));
			await takeAnswers();
			await startWaiting();
		});
		const stateAfter = async (_ctx: unknown, seconds: string, state: string) => {
			await waiting.pass(Number(seconds));
			expect(waiting.state).toBe(state);
		};
		Then('after {any} seconds the command {string}', stateAfter);
		Then('after {any} second the command {string}', stateAfter);
		step('Claude hands the new round over', async () => {
			expect(await disk.handOver(disk.path(1), disk.text(1))).toEqual([]);
		});
		step('the user has emptied the done box, and the command has ended with "paused"', async () => {
			disk.pauseAnswer(disk.path(1));
			await waiting.pass(2);
			expect(waiting.state).toBe('has ended with paused');
		});
		step('Claude has started the command that this end names', () => {
			command = /node ".*$/.exec(waiting.end!.says)![0];
			return startWaiting();
		});
		// Its clock stands still from now on.
		step('the command was stopped', () => undefined);
		step('Claude starts the same command again', () => {
			firstWaiting = waiting;
			return startWaiting();
		});
		step('Claude starts the command that the bridge names', startWaiting);
		And('the first command has ended with "replaced"', async () => {
			await firstWaiting!.pass(1);
			expect(firstWaiting!.state).toBe('has ended with replaced');
		});
		step('the memory of the bridge is {string} for 3 seconds', async (_ctx, state: string) => {
			const { memory } = partsOf(command);
			const text = readFileSync(memory, 'utf8');
			if (state === 'half written') writeFileSync(memory, text.slice(0, text.length / 2));
			else rmSync(memory);
			await waiting.pass(3);
			expect(waiting.state).toBe('still waits');
			writeFileSync(memory, text);
		});
		step('the memory of the bridge has a form that the command does not know', () => {
			const { memory } = partsOf(command);
			writeFileSync(memory, changed('"form": 1', '"form": 2', readFileSync(memory, 'utf8')));
		});
		Then('the command ends without an answer, and names a new Claude session', async () => {
			await expect(waiting.pass(1)).rejects.toThrow('Start a new Claude session.');
			const { line, code } = await runWait([partsOf(command).memory], disk.outside);
			expect(line).toMatch(/^This is no answer of the user\. .*Start a new Claude session\.$/);
			expect(code).toBe(1);
		});
		Given('the home folder {string} and the project {string}', (_ctx, home: string, project: string) => {
			disk.close();
			disk = new BridgeOnDisk({ home, project });
			writeBridge(disk.outside.program);
		});
		step('Claude has handed a round over, and the user has sent the answers', async () => {
			await handOverFirst();
			disk.send(disk.path(1));
		});
		step('Claude starts the command in {string}', async (_ctx, shell: string) => {
			ended = await runIn(shell, command, disk.home);
		});
		Then('its last line begins with "answered"', () => {
			expect(ended).toEqual({ code: 0, out: expect.stringMatching(/^answered: .*\r?\n$/) });
		});

		step('Claude has written a round with {string} as its first line, and has not handed it over', async (_ctx, first: string) => {
			await place('Guided tests', { pr: 25 });
			if (placed.is !== 'free') throw new Error(`The bridge gives no file: ${placed.is}`);
			disk.write(1, `${FIRST_LINES[first]!}${roundText(`${placed.heading}the questions`)}`);
		});
		step('the user has sent the answers', () => disk.send(disk.path(1)));
		step('Claude reads the answers', takeAnswers);
		Then('Claude gets the text that the user has sent', () => {
			expect(taken).toMatchObject({ file: disk.path(1), round: 1, text: sent });
		});
		And('the file says in a new first line that the answers were read, {string}', (_ctx, place: string) => {
			expect(disk.text(1)).toBe(WITH_READ[place]!(sent));
		});
		Then('Claude gets the text that the user has sent, only with another first line', () => {
			const text = roundText('# PR 25, round 1: the questions').replace('- [ ] yes', '- [x] yes');
			expect(taken.text).toBe(READ + changed('- [ ] **Paused**', '- [x] **Paused**', text));
			expect(disk.text(1)).toBe(taken.text);
		});
		step('Claude has handed over a manual check with three steps', async () => {
			await place('Guided tests', { pr: 25 });
			expect(await disk.handOver(disk.path(1), threeSteps('# PR 25, round 1: the manual check'))).toEqual([]);
		});
		step(
			'the user has clicked "OK" at step 1, and "Something else" with the remark {string} at step 2',
			(_ctx, remark: string) => {
				const [before, one, two, ...rest] = disk.text(1).split('\n## ');
				const answered = changed('Remark:', `Remark: ${remark}`, changed('[ ] Something', '[x] Something', two!));
				disk.write(1, [before, changed('[ ] OK', '[x] OK', one!), answered, ...rest].join('\n## '));
				disk.send(disk.path(1));
			},
		);
		Then(
			'the bridge says "ok" for step 1, "other" with the remark {string} for step 2, and "open" for step 3',
			(_ctx, remark: string) => {
				expect(taken.steps).toEqual([
					{ heading: '1. The button', answer: 'ok', remark: 'Remark:' },
					{ heading: '2. The button', answer: 'other', remark: `Remark: ${remark}` },
					{ heading: '3. The button', answer: 'open', remark: 'Remark:' },
				]);
			},
		);
		step('Claude hands over a file with the line {string} in a code block above its heading', async (_ctx, line: string) => {
			const heading = '# PR 25, round 1: the questions';
			reasons = await disk.handOver(disk.path(1), `\`\`\`\n${line}\n\`\`\`\n\n${roundText(heading)}`);
		});

		step('the work {string} runs in file {number}', (_ctx, work: string, number: number) => runsIn(work, number));
		step('pull request {number} of the work {string} runs in file {number}', (_ctx, pr: number, work: string, number: number) =>
			runsIn(work, number, pr),
		);
		step('the user has answered in file {number}, and Claude has read it', (_ctx, number: number) =>
			answerAndRead(disk.path(number)),
		);
		step('the work in file {number} is finished', async (_ctx, number: number) => {
			expect(await disk.finish(disk.path(number))).toMatchObject({ is: 'finished' });
		});
		step('the user has added a line to file {number}', (_ctx, number: number) =>
			disk.write(number, `${disk.text(number)}\nBut the icon is still wrong.\n`),
		);
		step('the user has deleted file {number}', (_ctx, number: number) => disk.remove(number));
		step(
			'file {number} has the state {string} and a done box that is {string}, and was changed {any} hours ago',
			(_ctx, number: number, state: string, box: string, hours: string) => {
				const round = roundText('# Icons, round 1: the colours');
				const isTicked = box === 'ticked';
				const boxed = isTicked ? changed('- [ ] **Paused**', '- [x] **Paused**', round) : round;
				disk.write(number, `> ${state} **A state.**\n\n${boxed}`, Number(hours) * HOUR_MS);
			},
		);
		step(
			'Claude has asked for the file of the work {string} {any} minutes ago, and has written nothing',
			async (_ctx, work: string, minutes: string) => {
				await place(work);
				expect(placed).toMatchObject({ is: 'free', file: disk.path(1) });
				disk.pass((Number(minutes) / 60) * HOUR_MS);
			},
		);
		step('the settings of the project name the folder {string}', (_ctx, folder: string) =>
			disk.write('.vscode/settings.json', `{\n\t"graspmark.questions.folder": "${folder}"\n}\n`),
		);
		step('the project has no folder {string}', (_ctx, folder: string) => disk.removeFolder(folder));
		step('the project has Git', () => disk.startGit());
		step('Git tracks file {number}', (_ctx, number: number) => disk.track(number));
		step('the session works in a linked working tree of the project', () => disk.linkWorkingTree());

		step('Claude asks for the file of the work {string}', (_ctx, work: string) => place(work));
		step('Claude asks for the file of the new work {string}', (_ctx, work: string) => place(work, { isNew: true }));
		step('a new session asks for the file of the work {string}, pull request {string}', (_ctx, work: string, pr: string) =>
			place(work, { pr: prOf(pr) }),
		);
		step('two bridges ask at the same moment, each for the file of a new work of its own', async () => {
			together = await placeAtOnce(disk);
		});
		Then('the bridge gives file {any}', (_ctx, number: string) => {
			expect(placed).toMatchObject({ is: 'free', file: disk.path(Number(number)) });
		});
		Then('the bridge gives the file {string}', (_ctx, file: string) => {
			expect(placed).toMatchObject({ is: 'free', file: disk.path(file) });
		});
		Then('one bridge gets file {number}, and the other one gets file {number}', (_ctx, one: number, other: number) => {
			for (const numbers of together) expect(numbers.toSorted()).toEqual([one, other]);
		});
		Then(
			'the bridge gives no file, and names pull request {number} of the work {string} with round {number}',
			(_ctx, pr: number, work: string, round: number) => {
				expect(placed).toEqual({ is: 'unknown', running: [{ file: disk.path(1), work, pr, round }] });
				expect(disk.memories()).toHaveLength(1);
			},
		);
		And('the answer says that file {number} belongs to the work {string}', (_ctx, number: number, work: string) => {
			expect(lowerFile(number)).toMatchObject({ by: 'dialogue', work, changed: expect.any(Number) });
		});
		And('the answer says that file {number} has a remark of the user', (_ctx, number: number) => {
			expect(lowerFile(number)).toMatchObject({ by: 'remark' });
		});
		And('Git sees neither file {number}, nor file {number}, nor an image of a question file', (_ctx, one: number, other: number) => {
			disk.write(one, 'an answer');
			disk.write(other, 'an answer');
			disk.write('.doc/Shop-dialogue-images/a.png', 'an image');
			disk.write('.doc/spec.md', 'a file that Git has to see');
			expect(disk.git('status', '--porcelain', '--untracked-files=all')).toBe('?? .doc/spec.md\n');
		});
		And('one line was added to {string}', (_ctx, file: string) => {
			expect(disk.text(`.git/${file}`)).toBe(`${disk.excludeBefore}Shop-dialogue*\n`);
		});

		step(
			'round {any} of the work {string}, pull request {string}, is over',
			(_ctx, round: string, work: string, pr: string) => finishRounds(Number(round), work, prOf(pr)),
		);
		step(
			'round {number} of the work {string}, pull request {string}, waits for the user',
			async (_ctx, round: number, work: string, pr: string) => {
				await finishRounds(round - 1, work, prOf(pr));
				await handOverNext(work, { pr: prOf(pr) });
			},
		);
		step('the user {string}', (_ctx, deed: string) => DEEDS[deed]!(disk, disk.path(1)));
		for (const who of ['Claude asks', 'Claude has asked', 'a new session asks']) {
			step(`${who} for the next round of the work {string}, pull request {string}`, (_ctx, work: string, pr: string) =>
				place(work, { pr: prOf(pr) }),
			);
		}
		step('Claude asks for the next round with the pattern {string}', (_ctx, headingPattern: string) =>
			place('Guided tests', { pr: 25, headingPattern }),
		);
		step('Claude hands the round over again', async () => {
			const written = disk.text(1);
			reasons = await disk.handOver(disk.path(1), written.slice(written.indexOf('# ')));
		});
		step('Claude hands over a file with the heading {string}', async (_ctx, heading: string) => {
			reasons = await disk.handOver(disk.path(1), roundText(heading));
		});
		Then('the bridge accepts the round', () => {
			expect(reasons).toEqual([]);
		});
		Then('the bridge refuses the round, and the reason names {string}', (_ctx, beginning: string) => {
			expect(reasons).toHaveLength(1);
			expect(reasons[0]).toContain(`"${beginning} "`);
		});
		Then('the heading of the round has to begin with {string}', (_ctx, beginning: string) => {
			expect(placed).toMatchObject({ is: 'free', heading: `${beginning} ` });
		});
		Then(
			'the bridge says that round {number} is {string}, and that Claude needs {string} now',
			(_ctx, round: number, state: string, next: string) => {
				expect(placed).toMatchObject({ is: state, file: disk.path(1), round, next });
			},
		);

		step('the answers were read', async () => {
			await handOverFirst();
			disk.send(disk.path(1));
			await takeAnswers();
		});
		step('no window is open', () => {
			disk.falseWindows.isOpen = false;
		});
		step('a window has a correction that is not saved', () => {
			disk.falseWindows.unsaved = () => true;
		});
		step('a window has a correction, which the user saves and sends after {number} seconds', (_ctx, seconds: number) => {
			const end = disk.outside.now() + seconds * 1000;
			disk.falseWindows.unsaved = () => {
				if (disk.outside.now() < end) return true;
				if (disk.text(1).includes('- [ ] no')) disk.send(disk.path(1), 'no');
				return false;
			};
		});
		step('in the moment before the bridge writes, {string}', (_ctx, what: string) => {
			let isOver = false;
			disk.falseWindows.unsaved = () => {
				if (!isOver) EVENTS[what]!();
				if (!isOver) kept = disk.text(1);
				isOver = true;
				return false;
			};
		});
		step('Claude finishes the work, and {string} is open', (_ctx, open: string) =>
			finishWork({ stillOpen: open === 'nothing' ? [] : [open] }),
		);
		step('Claude finishes the work with the outcome {string}', (_ctx, outcome: string) =>
			finishWork({ outcome: outcome.replace('\\n', '\n') }),
		);
		Then('the bridge says {string}', (_ctx, answer: string) => {
			expect(answered).toMatchObject({ is: answer, file: disk.path(1) });
		});
		Then('the bridge says {string}, and that Claude needs {string} now', (_ctx, answer: string, next: string) => {
			expect(answered).toMatchObject({ is: answer, file: disk.path(1), next });
		});
		Then('the bridge says {string}, and the first line of file 1 is {string}', (_ctx, answer: string, line: string) => {
			expect(answered).toMatchObject({ is: answer, file: disk.path(1) });
			expect(disk.text(1).split('\n')[0]).toBe(line);
		});
		Then('the bridge refuses it, and the reason names {string}', (_ctx, named: string) => {
			expect(answered).toBeInstanceOf(Refusal);
			expect((answered as Refusal).message).toContain(named);
		});
		And('the window is asked for the sound {number} time', (_ctx, times: number) => {
			expect(disk.falseWindows.sounds).toEqual(Array<string>(times).fill(disk.path(1)));
			expect(answered).toMatchObject({ sound: 'asked' });
		});
		And('the bridge says that no window has played the sound', () => {
			expect(answered).toMatchObject({ sound: 'no window' });
		});
		for (const what of ['is as it was', 'holds what was saved in this moment']) {
			And(`file 1 ${what}, and nobody is asked for the sound`, () => {
				expect(disk.text(1)).toBe(kept);
				expect(disk.falseWindows.sounds).toEqual([]);
			});
		}
		And('file 1 holds the correction, and nobody is asked for the sound', () => {
			expect(disk.text(1)).toBe(changed('- [ ] no', '- [x] no', kept));
			expect(disk.falseWindows.sounds).toEqual([]);
		});
		And('the bridge has waited {number} seconds for the correction', (_ctx, seconds: number) => {
			// The clock runs on by itself for some milliseconds.
			expect(Math.floor((disk.outside.now() - Date.now()) / 1000)).toBe(seconds);
		});
		Then(
			'file 1 holds only the state line {string}, the heading {string} and the outcome',
			(_ctx, line: string, heading: string) => {
				expect(disk.text(1)).toBe(`${line}\n\n${heading}\n\nMerged, see [the notes](notes.md).\n`);
			},
		);

		step('the answers of a Hungarian round were read', async () => {
			await place('Vezetett tesztek', { headingPattern: '{work}, {n}. kör' });
			const text = roundText('# Vezetett tesztek, 1. kör: a kérdések');
			expect(await disk.handOver(disk.path(1), changed('- [ ] yes\n- [ ] no', '- [ ] igen\n- [ ] nem', text))).toEqual([]);
			disk.send(disk.path(1), 'igen');
			await takeAnswers();
		});
		step('Claude needs the user in {string} for the task {string}', (_ctx, where: string, task: string) => needUser(where, task));
		And('nothing else in file 1 has changed', () => {
			const rest = (text: string) => text.slice(text.indexOf('\n'));
			expect(rest(disk.text(1))).toBe(rest(kept));
		});
		Then('the first line of file 1 is {string}', (_ctx, line: string) => {
			expect(disk.text(1).split('\n')[0]).toBe(line);
		});
		for (const times of ['time', 'times']) {
			And(`the window is asked for the signal {number} ${times}`, (_ctx, count: number) => {
				expect(disk.falseWindows.signals).toEqual(Array<string>(count).fill(disk.path(1)));
				// The sound of finished work would tell the user the opposite.
				expect(disk.falseWindows.sounds).toEqual([]);
				expect(answered).toMatchObject({ signal: 'asked' });
			});
		}
		And('file 1 is as it was, and nobody is asked for the signal', () => {
			expect(disk.text(1)).toBe(kept);
			expect(disk.falseWindows.signals).toEqual([]);
		});
		And('the bridge says that no window has given the signal', () => {
			expect(answered).toMatchObject({ signal: 'no window' });
		});
		step('the setting for the sound is {string}', (_ctx, value: string) => {
			sounds = soundsOf(value);
		});
		step('the bell has rung {any} times for the questions in file 1', async (_ctx, times: string) => {
			startBell();
			await handOverFirst();
			await bell!.report();
			disk.send(disk.path(1));
			await takeAnswers();
			await bell!.report();
			expect(signals).toBe(Number(times));
		});
		And('the bell has still rung {any} times', async (_ctx, times: string) => {
			await bell!.report();
			expect(signals).toBe(Number(times));
		});

		step('Graspmark gives the signal for new questions in file 1', startBell);
		for (const keyword of [And, Then]) {
			keyword('the user has heard the signal {number} time', async (_ctx, times: number) => {
				await bell!.report();
				expect(signals).toBe(times);
			});
		}

		const copyPath = () => join(disk.bridgeFolder, 'bridge', 'bridge.js');
		const startGraspmark = () => {
			const folder = join(disk.home, 'package');
			writePackage(folder, COPY_VERSION);
			return keepBridgeCopy(folder, disk.bridgeFolder);
		};
		/** The name of the bridge in `COPIES`, and whether it has no engine beside it. */
		const partsOfCopy = (copy: string): [bridge: string, isWithout: boolean] => [
			copy.replace(/(?: without|, with) the engine$/, ''),
			copy.endsWith(' without the engine'),
		];
		Given('the home folder has {string}', (_ctx, copy: string) => {
			if (copy === 'no copy') return expect(existsSync(copyPath())).toBe(false);
			mkdirSync(dirname(copyPath()), { recursive: true });
			const [bridge, isWithout] = partsOfCopy(copy);
			writeFileSync(copyPath(), COPIES[bridge]!());
			if (!isWithout) for (const name of ENGINE_FILES) writeFileSync(join(dirname(copyPath()), name), OTHER_ENGINE);
		});
		When('VS Code starts with Graspmark 0.5.10', async () => {
			expect(await startGraspmark()).toBe(copyPath());
		});
		When('VS Code starts with Graspmark 0.5.10, and the copying stops in the middle of the bridge', async () => {
			const writeFile = promises.writeFile;
			const stopped = new Promise<void>((resolve) => {
				vi.spyOn(promises, 'writeFile').mockImplementation(async (path, text, options) => {
					const whole = bridgeText(COPY_VERSION);
					const isBridge = text === whole;
					await writeFile(path, isBridge ? whole.slice(0, whole.length / 2) : text, options);
					if (!isBridge) return;
					resolve();
					// The rest never comes.
					await new Promise(() => undefined);
				});
			});
			void startGraspmark();
			await stopped;
			vi.restoreAllMocks();
		});
		Then('the copy still runs, and it is version 0.5.9', async () => {
			const claude = new BridgeClient();
			await claude.startCopy(copyPath(), disk);
			expect(claude.version).toBe('0.5.9');
			await claude.close();
		});
		And('the engine of Graspmark 0.5.10 is beside it already', () => {
			const textsIn = (folder: string) => ENGINE_FILES.map((name) => readFileSync(join(folder, name), 'utf8'));
			expect(textsIn(dirname(copyPath()))).toEqual(textsIn(join(disk.home, 'package')));
		});
		When('two windows of VS Code start at once with Graspmark 0.5.10', async () => {
			looks = [];
			let isOver = false;
			const looking = (async () => {
				while (!isOver) looks.push(await promises.readFile(copyPath(), 'utf8'));
			})();
			await Promise.all([startGraspmark(), startGraspmark()]);
			isOver = true;
			await looking;
		});
		Then('every look at the copy meanwhile finds a whole one', () => {
			const whole = [COPIES['a copy of version 0.5.9']!(), COPIES['the bridge of Graspmark 0.5.10']!()];
			expect(looks.length).toBeGreaterThan(0);
			expect(looks.filter((text) => !whole.includes(text))).toEqual([]);
		});
		for (const keyword of [Then, And]) {
			keyword('the home folder has {string}', (_ctx, copy: string) => {
				const [bridge, isWithout] = partsOfCopy(copy);
				expect(readFileSync(copyPath(), 'utf8') === COPIES[bridge]!(), copy).toBe(true);
				const engine = ENGINE_FILES.map((name) => join(dirname(copyPath()), name)).filter((path) => existsSync(path));
				const isOfPackage = bridge === 'the bridge of Graspmark 0.5.10';
				const wanted = ENGINE_FILES.map((name) => (isOfPackage ? readFileSync(join(disk.home, 'package', name), 'utf8') : OTHER_ENGINE));
				expect(engine.map((path) => readFileSync(path, 'utf8'))).toEqual(isWithout ? [] : wanted);
			});
		}
		And('no other files are left beside the copy', () => {
			expect(readdirSync(dirname(copyPath())).sort()).toEqual(COPIED_FILES);
		});
		When('a test copy of VS Code starts', () => undefined);
		Then('its own folder has the bridge of the installed Graspmark, with the licences', () => {
			expect(readWindowObservations().bridgeCopy).toEqual({
				files: COPIED_FILES,
				isInstalledBridge: true,
				areInstalledLicences: true,
			});
		});
		And('the copy in the home folder of the user is as it was', () => {
			const { before, after } = readWindowObservations().bridgeOfUser!;
			expect(after).toEqual(before);
		});
		Given('a project is open in VS Code with the installed Graspmark', () => undefined);
		When('Claude hands a round to the copy of the bridge', () => {
			expect(readWindowObservations().realBridge).toMatchObject({ handedOver: 'opened' });
		});
		Then('the question file is on the tab in front, as a page with the button "Send"', () => {
			const { file, frontTab, sendButtons, text } = readWindowObservations().realBridge!;
			expect({ frontTab, sendButtons }).toEqual({ frontTab: file, sendButtons: 1 });
			expect(text).toContain('the colours');
		});

		const openWindow = async () => {
			window ??= new FalseWindow();
			await window.start();
			expect(window.listener).toMatchObject({ isListening: true });
			held = window.file;
		};
		const askToOpen = async (headers: Record<string, string>, file: string) => {
			window!.write('questions.md');
			window!.write('notes.txt');
			const path = file.startsWith('//') ? file : window!.path(file);
			got = await ask(window!.file.port, 'open', { headers, body: JSON.stringify({ path }) });
		};
		Given('a window of VS Code is open', openWindow);
		When('a window of VS Code opens', async () => {
			const chmod = vi.spyOn(promises, 'chmod');
			const writeFile = vi.spyOn(promises, 'writeFile');
			await openWindow();
			// Copied, because the calls are forgotten after each step.
			rights = { folder: [...chmod.mock.calls], file: [...writeFile.mock.calls] };
		});
		When('a program with {any} asks the window to open {string}', (_ctx, sender: string, file: string) =>
			askToOpen(SENDERS[sender]!(held.token), file),
		);
		When('a program with no key sends the request {string}', async (_ctx, name: string) => {
			const body = JSON.stringify({ path: window!.write('questions.md') });
			got = await ask(held.port, name, { headers: SENDERS['no key']!(''), body });
		});
		Then('the window opens the file', () => {
			expect(got.answer).toEqual({ is: 'opened' });
			expect(window!.asked).toEqual([`open ${pathForm(window!.path('questions.md'))}`]);
		});
		Then('the window refuses it because of {string}', (_ctx, reason: string) => {
			expect(got.answer).toEqual({ refused: reason });
			expect(got.status).toBeGreaterThanOrEqual(400);
			expect(window!.asked).toEqual([]);
		});
		When('the window closes and starts again', async () => {
			window!.closeWindow();
			await window!.start();
		});
		Then('the file of the window holds another key', () => {
			expect(window!.windowFiles()).toHaveLength(1);
			expect(window!.file.token).not.toBe(held.token);
		});
		When('the old key comes with a request to open {string}', (_ctx, file: string) =>
			askToOpen(rightHeaders(held.token), file),
		);
		Then('the file of the window holds the port, the key and the process', async () => {
			expect(window!.windowFiles()).toHaveLength(1);
			expect(held).toEqual({ port: expect.any(Number), token: expect.stringMatching(/^[0-9a-f]{64}$/), pid: process.pid });
			expect((await ask(held.port, 'hello', { headers: rightHeaders(held.token) })).status).toBe(200);
		});
		When('the window closes', () => window!.closeWindow());
		Then('the file of the window is gone, and nobody listens any more', async () => {
			expect(window!.windowFiles()).toEqual([]);
			await expect(ask(held.port, 'hello', { headers: rightHeaders(held.token) })).rejects.toMatchObject({ code: 'ECONNREFUSED' });
		});
		Then('only the user may read the file of the window and its folder', () => {
			const { path } = window!.windowFiles()[0]!;
			const folder = dirname(path);
			expect(rights.folder).toEqual([[folder, 0o700]]);
			// The file gets its rights when it is created, under its first name.
			expect(rights.file).toEqual([
				[expect.stringContaining(folder), expect.any(String), { flag: 'wx', mode: 0o600 }],
			]);
			if (process.platform === 'win32') return;
			expect(statSync(folder).mode & 0o777).toBe(0o700);
			expect(statSync(path).mode & 0o777).toBe(0o600);
		});

		step('Claude has told the stage {string}', (_ctx, stage: string) => tell({ stage }));
		step('Claude has told the stage {string} and the pull request {number}', (_ctx, stage: string, pr: number) => tell({ stage, pr }));
		step('Claude has told the stage {string}, the pull request {number} and the tasks {string}', (_ctx, stage: string, pr: number, tasks: string) =>
			tell({ stage, pr, tasks: taskFile(tasks) }),
		);
		When('Claude tells the stage {string}', (_ctx, stage: string) => tell({ stage }));
		When('Claude tells the pull request {number}', (_ctx, pr: number) => tell({ pr }));
		When('Claude tells only the {any} {string}', (_ctx, what: string, value: string) => {
			const line = value.replace('\\n', '\n');
			const told: Record<string, () => Omit<Partial<Progress>, 'folder'>> = {
				stage: () => ({ stage: line }),
				report: () => ({ report: line }),
				minutes: () => ({ minutesLeft: Number(value) }),
				tasks: () => ({ tasks: taskFile(value) }),
				'pull request': () => ({ pr: Number(value) }),
			};
			return tell(told[what]!());
		});
		When('Claude gets the answer {string}', async (_ctx, is: string) => {
			const next = async () => {
				const placed = await disk.place({ work: 'Guided tests' });
				if (placed.is === 'unknown') throw new Error(placed.is);
				return placed;
			};
			let said: string;
			if (is === 'recorded') said = progressAnswer(await disk.progress({ work: 'Guided tests' }));
			else {
				const placed = await next();
				if (is === 'free') said = placeAnswer(placed);
				else {
					await disk.handOver(placed.file, roundText(`${'heading' in placed ? placed.heading : ''}the questions`));
					if (is === 'waiting') said = placeAnswer(await next());
					else {
						if (is === 'taken') disk.send(placed.file);
						said = takeAnswer(await disk.take(placed.file))[0]!;
					}
				}
			}
			expect(said.split('\n')[0]).toBe(is);
			answerText = said;
		});
		Then('the answer asks for a report about every 5 minutes: {any}', (_ctx, asks: string) => {
			expect(/call "progress" about every 5 minutes/.test(answerText)).toBe(asks === 'yes');
		});
		step('Claude has told the report {string} and {number} minutes left', (_ctx, report: string, minutesLeft: number) =>
			tell({ report, minutesLeft }),
		);
		for (const keyword of [Then, And]) {
			keyword('the record has the reports {string}', (_ctx, texts: string) => {
				expect(theRecord().reports?.map(({ text }) => text).join(', ')).toBe(texts);
			});
			keyword('the record expects the end in {number} minutes', (_ctx, minutes: number) => {
				const { at, told } = theRecord().end!;
				expect(at - told).toBe(minutes * 60_000);
			});
		}
		When('Claude tells the tasks {string} of this working tree', (_ctx, tasks: string) => {
			writeFileSync(disk.sessionPath(tasks), '- [ ] **1. The first task.**\n');
			return tell({ tasks: disk.sessionPath(tasks) });
		});
		When('Claude tells the stage {string} of the work {string}', (_ctx, stage: string, work: string) => tell({ work, stage }));
		When('Claude tells the stage {string} and the pull request {number} of the work {string}', (_ctx, stage: string, pr: number, work: string) =>
			tell({ work, stage, pr }),
		);
		step('Claude has read the answers of a round without a pull request', async () => {
			await handOverNext('Guided tests', {});
			disk.send(disk.path(1));
			await takeAnswers();
		});
		step('there is a second record {string}, and both have the pull request {number}', async (_ctx, work: string, pr: number) => {
			await disk.progress({ work, stage: 'Planning' });
			for (const { path, text } of disk.records()) writeFileSync(path, JSON.stringify({ ...JSON.parse(text), pr }));
			expect(disk.records()).toHaveLength(2);
		});
		step('Claude tells that the work has ended', () => tell({ done: true }));
		When('Claude tells that the work {string} with the pull request {number} has ended', (_ctx, work: string, pr: number) =>
			tell({ work, pr, done: true }),
		);
		Then('the bridge says "replaced", and how Claude can end the work with "progress"', () => {
			expect(answered).toMatchObject({ is: 'replaced' });
			expect(finishAnswer(answered as Finished)).toMatch(/has ended.*"progress".*"done"/);
		});
		When('Claude tells it a second time', () => tell({ done: true }));
		When('Claude finishes the work without its file', async () => {
			answered = await disk.finish(disk.path(1)).catch((error: Error) => error) as Error;
		});
		When('Claude tells the stage {string} and finishes the work at the same moment', async (_ctx, stage: string) => {
			const claude = await new BridgeClient().connect(disk);
			const answers = await Promise.all([
				claude.call('progress', { folder: disk.project, work: 'Guided tests', stage }),
				claude.call('finish', { file: disk.path(1), outcome: 'Merged.', stillOpen: [] }),
			]);
			await claude.close();
			expect(answers.map(({ is }) => is)).toEqual(['recorded', 'finished']);
		});
		for (const keyword of [Then, And]) {
			keyword('the record has the stage {string}, the pull request {string} and the tasks {string}', (_ctx, stage: string, pr: string, tasks: string) => {
				const { stage: told, ...record } = theRecord();
				expect(told?.text).toBe(stage);
				expect(record.pr).toBe(prOf(pr));
				expect(record.tasks).toBe(tasks === 'none' ? undefined : disk.path(tasks));
			});
		}
		Then('the record has the tasks {string} of this working tree', (_ctx, tasks: string) => {
			expect(theRecord().tasks).toBe(disk.sessionPath(tasks));
			expect(disk.sessionPath(tasks)).not.toBe(disk.path(tasks));
		});
		And('the record has the name {string}', (_ctx, work: string) => {
			expect(theRecord().work).toBe(work);
		});
		Then('the answer names the other work {string}', (_ctx, work: string) => {
			expect(recorded?.others.map((other) => other.work)).toEqual([work]);
		});
		And('the answer names no other work', () => {
			expect(recorded?.others).toEqual([]);
		});
		And('since then, {any}', async (_ctx, what: string) => {
			if (what.startsWith('the user')) disk.send(disk.path(1), 'no');
			if (!what.startsWith('Claude')) return;
			await place('Guided tests');
			if (placed.is !== 'free') throw new Error(`The bridge gives no file: ${placed.is}`);
			writeFileSync(disk.path(1), roundText(`${placed.heading}the questions`));
		});
		Then('the bridge accepts it, and there is no record', () => {
			expect(recorded).toMatchObject({ is: 'ended' });
			expect(disk.records()).toEqual([]);
		});
		Then('there is no record', () => {
			expect(disk.records()).toEqual([]);
		});
		for (const keyword of [Then, And]) {
			keyword('the number of records is {any}', (_ctx, number: string) => {
				expect(disk.records()).toHaveLength(Number(number));
			});
		}
		And('the question in file {number} still waits for the user', async (_ctx, number: number) => {
			expect(disk.text(number).startsWith(WAITING)).toBe(true);
			await place('Guided tests');
			expect(placed).toMatchObject({ is: 'waiting', file: disk.path(number) });
		});
	});

	registerAllScenarios(feature, Rule);
});
