import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { Placed } from '../../../src/bridge/place';
import { headingBeginning, reasonsAgainst, stateLine, withStateLine } from '../../../src/questionRound';
import { registerAllScenarios } from '../../support/allScenarios';
import { BridgeOnDisk, HOUR_MS, roundText } from '../../support/bridgeOnDisk';
import { placeAtOnce } from '../../support/twoBridges';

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
const LABEL = '**You should see:**';
const EXPECTED = `${LABEL} the text is easy to read. <!-- graspmark:expect -->`;
const OPEN_STEP = `## 2. The button

**Do:** switch to a dark theme.

${EXPECTED}

- [ ] OK <!-- graspmark:ok -->
${OTHER_BOX}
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
	'a round that was already answered': () => changed(DONE_BOX, DONE_BOX.replace('[ ]', '[x]')),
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
	'a step checked by Claude without the sign "expect"': () =>
		changedStep(' <!-- graspmark:expect -->', '', CHECKED_STEP),
};

const NEW_STATE = stateLine('⏳', 'WAITING FOR YOU.', 'Press Send at the end.')!;
const PLACES: Record<string, (text: string) => string> = {
	'in the place of the old one': (text) => changed(OLD_STATE, `${NEW_STATE}\n\n`, text),
	'in front of its text': (text) => `${NEW_STATE}\n\n${text}`,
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

// `{any}` stands for a number that comes from a table without quotation marks.
describeFeature(feature, ({ Rule, defineSteps, BeforeEachScenario, AfterEachScenario }) => {
	let text: string;
	let isRead: boolean;
	let reasons: string[];
	let disk: BridgeOnDisk;
	let placed: Placed;
	/** The number of the file that each of two bridges got, for each project. */
	let together: number[][];

	BeforeEachScenario(() => {
		disk = new BridgeOnDisk();
	});
	AfterEachScenario(() => disk.close());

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
	const lowerFile = (number: number) =>
		placed.is === 'free' && placed.lower.find(({ file }) => file === disk.path(number));

	defineSteps(({ Given, When, Then, And }) => {
		/** A step that prepares an example, or that is its event. */
		const step: typeof And = (...definition: Parameters<typeof And>) => {
			for (const keyword of [Given, When, And]) keyword(...definition);
		};

		Given('Claude has written {string}', (_ctx, file: string) => {
			text = FILES[file]!();
			isRead = file === 'a round that was already answered';
		});
		When('Claude hands the file to the bridge', () => {
			const beginning = headingBeginning('{work}, round {n}', { work: 'Guided tests', pr: 25 }, 3);
			reasons = reasonsAgainst(text, { beginning, isRead });
		});
		Then('the bridge accepts the file', () => {
			expect(reasons).toEqual([]);
		});
		And('the file has a new state line, {string}', (_ctx, place: string) => {
			expect(withStateLine(text, NEW_STATE)).toBe(PLACES[place]!(text));
		});
		Then('the bridge refuses the file, and its only reason says {string}', (_ctx, reason: string) => {
			expect(reasons).toHaveLength(1);
			// The reasons name a sign as it is written in the file.
			expect(reasons[0]!.replace(/<!-- (.*?) -->/g, '$1')).toContain(reason);
		});

		step('the work {string} runs in file {number}', (_ctx, work: string, number: number) => runsIn(work, number));
		step('pull request {number} of the work {string} runs in file {number}', (_ctx, pr: number, work: string, number: number) =>
			runsIn(work, number, pr),
		);
		step('the user has answered in file {number}, and Claude has read it', (_ctx, number: number) =>
			answerAndRead(disk.path(number)),
		);
		step('the work in file {number} is finished', (_ctx, number: number) => disk.finish(disk.path(number)));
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
	});

	registerAllScenarios(feature, Rule);
});
