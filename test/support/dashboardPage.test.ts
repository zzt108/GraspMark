/** What the cards of the Work Dashboard say, made out of the real files of a bridge. */
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DashboardCard, DashboardPage } from '../../src/dashboardMessages.ts';
import { dashboardPage } from '../../src/workPage.ts';
import type { Work } from '../../src/works.ts';
import { HOUR_MS, roundText } from './bridgeOnDisk.ts';
import { WorksOnDisk } from './worksOnDisk.ts';

const WORK = 'Export to PDF';
const CLAUDE_CODE = { name: 'Claude Code', client: 'claude-code', session: 'local_1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed' };

let scene: WorksOnDisk;
beforeEach(() => {
	scene = new WorksOnDisk();
	scene.bridge.outside.harness = CLAUDE_CODE;
});
afterEach(() => scene.close());

interface Call {
	work?: string;
	project?: string;
	topic?: string;
	pr?: number;
	minutesAfter?: number;
}

async function ask(time: string, { work = WORK, project = 'Shop', topic = 'the page size', pr, minutesAfter }: Call = {}): Promise<string> {
	scene.setTime(time);
	const placed = await scene.bridge.place({ folder: scene.project(project), work, pr });
	if (placed.is !== 'free') throw new Error(placed.is);
	expect(await scene.bridge.handOver(placed.file, roundText(`${placed.heading}${topic}`), minutesAfter)).toEqual([]);
	scene.touch(placed.file);
	return placed.file;
}

function send(time: string, file: string): void {
	scene.setTime(time);
	scene.bridge.send(file);
	scene.touch(file);
}

async function read(time: string, file: string): Promise<void> {
	scene.setTime(time);
	await scene.bridge.read(file);
}

async function tell(time: string, told: { stage?: string; report?: string; tasks?: string; minutesLeft?: number; pr?: number } = {}, work = WORK, project = 'Shop') {
	scene.setTime(time);
	await scene.bridge.progress({ folder: scene.project(project), work, ...told });
}

/** The only card, and the column in which it stands. */
async function card(): Promise<DashboardCard & { under: 'Waiting for you' | 'In progress' }> {
	const { waiting, inProgress } = await scene.dashboard();
	expect([...waiting, ...inProgress]).toHaveLength(1);
	return waiting[0] ? { ...waiting[0], under: 'Waiting for you' } : { ...inProgress[0]!, under: 'In progress' };
}

/** A card of a work that the files of a bridge cannot hold in this way, or only with much effort. */
function cardOf(work: Partial<Work>, now = Date.now()): DashboardCard {
	const whole: Work = { key: 'a', project: 'Shop', name: WORK, section: 'claude', isOpened: true, activity: now, ...work };
	const page = dashboardPage({ now, isBridgeUsed: true, hasFolder: true, list: [whole], leftOut: 0 });
	return [...page.waiting, ...page.inProgress][0]!;
}

const names = (cards: DashboardPage['waiting']) => cards.map(({ project, name }) => `${project}: ${name}`);

describe('Work.WaitingShown', () => {
	it('a round that waits stands under "Waiting for you", with a link to its questions', async () => {
		await ask('09:00');
		expect(await card()).toMatchObject({ under: 'Waiting for you', project: 'Shop-1', name: WORK, state: 'Round 1: the page size.' });
		expect((await card()).links).toContainEqual({ what: 'questions', text: 'Open the questions', isLink: true });
		expect((await card()).activity).toBeUndefined();
	});

	it('the user pauses', async () => {
		const file = await ask('09:00');
		send('09:05', file);
		await read('09:06', file);
		scene.bridge.pauseAnswer(file);
		expect(await card()).toMatchObject({ under: 'Waiting for you', state: 'Paused. Press Send when you have finished.' });
	});

	it('the harness needs the user in another place', async () => {
		const file = await ask('09:00');
		send('09:05', file);
		await read('09:06', file);
		await scene.bridge.elsewhere(file, { where: 'the *new* terminal', task: 'start `npm test`' });
		expect(await card()).toMatchObject({
			under: 'Waiting for you',
			state: 'WAITING FOR YOU ELSEWHERE: the *new* terminal. One task: start `npm test`.',
		});
	});

	it('a question file of the scripts says only its heading', async () => {
		scene.questionFiles = [scene.path('Shop/Shop-dialogue-2.md')];
		scene.write(scene.questionFiles[0]!, `> ⏳ **Your turn.**\n\n${roundText('# PR 7, round 2: the theme')}`);
		const shown = await card();
		expect(shown).toMatchObject({ under: 'Waiting for you', project: 'Shop-2', name: 'PR 7, round 2: the theme', harness: 'The agent' });
		expect(shown.state).toBeUndefined();
		expect(shown.links.map(({ what }) => what)).toEqual(['questions']);
	});

	it('the works of the opened folder come first', async () => {
		await ask('09:00', { work: 'Icons' });
		await ask('10:00', { work: 'Opening book', project: 'Chess' });
		expect(names((await scene.dashboard()).waiting)).toEqual(['Shop-1: Icons', 'Chess-1: Opening book']);
	});

	it('no work of the opened folder is known', async () => {
		await ask('09:00', { project: 'Chess' });
		expect((await scene.dashboard()).note).toBe('No work of the opened folder is known.');
		await ask('09:00');
		expect((await scene.dashboard()).note).toBeUndefined();
	});
});

describe('Work.InProgressShown', () => {
	it('the answers are sent, then read, and then new questions are written', async () => {
		const file = await ask('09:00');
		send('11:40', file);
		expect(await card()).toMatchObject({
			under: 'In progress',
			state: 'You have sent your answers. Claude Code has not read them yet.',
			activity: 'Last activity: 11:40',
		});
		await read('11:45', file);
		expect(await card()).toMatchObject({ under: 'In progress', state: 'Claude Code has read your answers.', activity: 'Last activity: 11:45' });
		const placed = await scene.bridge.place({ work: WORK });
		if (placed.is !== 'free') throw new Error(placed.is);
		scene.write(placed.file, roundText(`${placed.heading}the margins`));
		expect(await card()).toMatchObject({ under: 'In progress', state: 'Claude Code writes new questions.' });
	});

	it('a work that has only told a stage has no state and no questions', async () => {
		await tell('09:05', { stage: 'Planning' });
		const shown = await card();
		expect(shown).toMatchObject({ under: 'In progress', project: 'Shop', activity: 'Last activity: 09:05' });
		expect(shown.state).toBeUndefined();
		expect(shown.links.map(({ what }) => what)).toEqual(['session', 'folder']);
	});

	it('the order is by name, so that a report does not move a card', async () => {
		await tell('09:00', { stage: 'Planning' }, 'Work 2');
		await tell('10:00', { stage: 'Planning' }, 'Work 10');
		expect(names((await scene.dashboard()).inProgress)).toEqual(['Shop: Work 2', 'Shop: Work 10']);
	});
});

describe('Work.WaitingTime', () => {
	it.each([
		['09:20', 'Waiting for less than a minute'],
		['09:21', 'Waiting for 1 minute'],
		['09:45', 'Waiting for 25 minutes'],
		['10:20', 'Waiting for 1 hour'],
		['11:30', 'Waiting for 2 hours'],
	])('asked at 09:20, at %s: %s', async (now, waiting) => {
		await ask('09:20');
		scene.setTime(now);
		scene.bridge.pass(20_000);
		expect((await card()).waiting).toBe(waiting);
	});

	it('the clock of the computer was set back', () => {
		const now = Date.now();
		expect(cardOf({ section: 'you', waitingSince: now + 90_000 }, now).waiting).toBe('Waiting for less than a minute');
	});

	it('the time is not known, or the work does not wait any more', async () => {
		expect(cardOf({ section: 'you' }).waiting).toBeUndefined();
		send('09:30', await ask('09:20'));
		expect((await card()).waiting).toBeUndefined();
	});

	it('a work that has waited longer, with an earlier activity, stays below', async () => {
		await ask('09:00', { work: 'Icons' });
		await ask('10:00', { work: 'Opening book', project: 'Chess' });
		scene.opened = [];
		expect(names((await scene.dashboard()).waiting)).toEqual(['Chess-1: Opening book', 'Shop-1: Icons']);
	});
});

describe('Work.HarnessShown', () => {
	it('the card names the harness, or says "The agent"', () => {
		const questions = { file: 'C:/a.md', is: 'read' } as const;
		expect(cardOf({ harness: { name: 'OpenCode', client: 'opencode' }, questions })).toMatchObject({
			harness: 'OpenCode',
			state: 'OpenCode has read your answers.',
		});
		expect(cardOf({ questions })).toMatchObject({ harness: 'The agent', state: 'The agent has read your answers.' });
	});
});

describe('Work.SessionOpened, Work.PullRequestLinked and Work.FolderOpened', () => {
	it('only what can be opened is a link, and the page gets no address', () => {
		const shown = cardOf({ harness: CLAUDE_CODE, pr: 7, prAddress: 'https://github.com/a/b/pull/7', folder: 'C:\\Git\\Shop' });
		expect(shown.links).toEqual([
			{ what: 'session', text: 'Switch to Claude Code', isLink: true },
			{ what: 'pullRequest', text: 'Pull request 7', isLink: true },
			{ what: 'folder', text: 'Open the folder', isLink: true },
		]);
		expect(JSON.stringify(shown)).not.toMatch(/github\.com|local_|C:/);
	});

	it('without an address, the pull request is only a text, and a terminal has no session', () => {
		expect(cardOf({ harness: { name: 'Claude Code', client: 'claude-code' }, pr: 7 }).links).toEqual([
			{ what: 'pullRequest', text: 'Pull request 7', isLink: false },
		]);
	});
});

describe('Work.StartShown', () => {
	it('on the same day only the time, later also the date', async () => {
		await tell('09:00', { stage: 'Planning' });
		scene.setTime('12:00');
		expect((await card()).started).toBe('Started 09:00');
		scene.passDays(1);
		expect((await card()).started).toBe('Started 2027-03-01 09:00');
	});

	it('an old work has no line', () => expect(cardOf({}).started).toBeUndefined());
});

describe('Work.StageShown', () => {
	it('the stage has the time when it was told', async () => {
		await tell('09:05', { stage: 'Phase 3, implementation' });
		scene.setTime('11:40');
		expect((await card()).stage).toEqual({ text: 'Phase 3, implementation', told: 'told 09:05' });
	});

	it('no stage was told', () => expect(cardOf({}).stage).toBeUndefined());
});

describe('Work.Reports', () => {
	const tellReports = async (count: number) => {
		for (let number = 1; number <= count; number++) await tell(`09:0${number}`, { report: `Task ${number}` });
	};

	it('of 5 reports the first 2 are shown only after a click', async () => {
		await tellReports(5);
		const { reports, earlier } = await card();
		expect(reports.map(({ time, text }) => `${time} ${text}`)).toEqual(['09:01 Task 1', '09:02 Task 2', '09:03 Task 3', '09:04 Task 4', '09:05 Task 5']);
		expect(earlier).toBe(2);
	});

	it('3 reports need no click', async () => {
		await tellReports(3);
		expect((await card()).earlier).toBe(0);
	});

	it('they are also shown while the work waits', async () => {
		await tellReports(1);
		await ask('09:10');
		expect(await card()).toMatchObject({ under: 'Waiting for you', reports: [{ time: '09:01', text: 'Task 1' }] });
	});
});

describe('Work.EstimatedEnd', () => {
	it.each([
		[1, 'about 1 minute'],
		[40, 'about 40 minutes'],
		[60, 'about 1 hour'],
		[90, 'about 1 hour 30 minutes'],
		[121, 'about 2 hours 1 minute'],
		[1440, 'about 24 hours'],
	])('%d minutes: %s', async (minutes, text) => {
		const file = await ask('14:00', { minutesAfter: minutes });
		expect((await card()).estimate).toEqual({ text: `Claude Code needs ${text} after your answers`, isOverdue: false });
		send('14:05', file);
		expect((await card()).estimate).toEqual({ text: `Claude Code needs ${text}`, isOverdue: false });
	});

	it('the answers are read, and the time passes', async () => {
		const file = await ask('13:50', { minutesAfter: 40 });
		send('13:55', file);
		await read('14:00', file);
		expect((await card()).estimate).toEqual({ text: 'Estimated end: 14:40', isOverdue: false });
		scene.setTime('14:41');
		expect((await card()).estimate).toEqual({ text: 'Estimated end: 14:40', isOverdue: true });
	});

	it('the end is on the next day', async () => {
		await tell('23:50', { minutesLeft: 20 });
		expect((await card()).estimate.text).toBe('Estimated end: 2027-03-02 00:10');
	});

	it('nothing was told', async () => {
		await ask('09:00');
		expect((await card()).estimate).toEqual({ text: 'No estimate', isOverdue: false });
	});
});

describe('Work.Silence', () => {
	it.each([
		['09:06', undefined],
		['09:07', 'No news for 7 minutes'],
		['10:00', 'No news for 1 hour'],
	])('told at 09:00, at %s: %s', async (now, silence) => {
		await tell('09:00', { stage: 'Planning' });
		scene.setTime(now);
		scene.bridge.pass(20_000);
		expect((await card()).silence).toBe(silence);
	});

	it('a work that waits for the user is not silent', async () => {
		await ask('09:00');
		scene.setTime('12:00');
		expect((await card()).silence).toBeUndefined();
	});
});

describe('Work.NoProgressShown', () => {
	it.each([
		[6, 1, 0],
		[8, 0, 1],
		[31, 0, 0],
	])('after %d days: %d cards and %d lines', async (days, cards, lines) => {
		await tell('09:00', { stage: 'Planning' });
		scene.passDays(days);
		const { inProgress, stopped } = await scene.dashboard();
		expect([inProgress.length, stopped.lines.length]).toEqual([cards, lines]);
		if (lines) expect(stopped.title).toBe('No progress for more than 7 days');
		if (lines) expect(stopped.lines[0]).toMatchObject({ name: 'Shop: Export to PDF', activity: 'Last activity: 2027-03-01 09:00' });
	});

	it('a work that waits stays after 40 days', async () => {
		await ask('09:00');
		scene.bridge.pass(40 * 24 * HOUR_MS);
		expect(await card()).toMatchObject({ under: 'Waiting for you', waiting: 'Waiting for 40 days' });
	});
});

describe('Work.TasksCounted', () => {
	const tasks = async (text: string) => {
		const file = join(scene.project('Shop'), 'todo.md');
		scene.write(file, text);
		await tell('09:00', { tasks: file });
		return (await card()).tasks;
	};

	it('some are ticked', async () => {
		const shown = await tasks('- [x] one\n- [ ] two\n- [ ] three\n- [ ] four\n');
		expect(shown).toEqual({ text: '1 of 4', share: 0.25, next: 'two' });
	});

	it('all are ticked', async () => expect(await tasks('- [x] one\n')).toEqual({ text: '1 of 1', share: 1, next: undefined }));

	it('the file cannot be read', async () => {
		await tasks('- [x] one\n');
		scene.delete(join(scene.path('Shop'), 'todo.md'));
		// A program that saves the file deletes it for a moment, so only the second look counts.
		await scene.look();
		expect((await card()).tasks).toEqual({ text: 'The file with the tasks cannot be read.' });
	});
});

describe('Work.FileNumbered', () => {
	it('the second question file of a project', async () => {
		await ask('09:00', { work: 'Icons' });
		const placed = await scene.bridge.place({ work: WORK, isNew: true });
		if (placed.is !== 'free') throw new Error(placed.is);
		await scene.bridge.handOver(placed.file, roundText(`${placed.heading}the size`));
		expect(names((await scene.dashboard()).waiting).sort()).toEqual(['Shop-1: Icons', 'Shop-2: Export to PDF']);
	});
});

describe('Work.OneWorkOneEntry', () => {
	it('two names with the same pull request are one card', async () => {
		await ask('09:00', { work: 'Guided tests', pr: 25 });
		await tell('09:05', { stage: 'Planning', pr: 25 }, 'Test guide');
		expect(await card()).toMatchObject({ name: 'Guided tests', stage: { text: 'Planning' } });
	});
});

describe('Work.RestShown', () => {
	it('one record is broken', async () => {
		await tell('09:00', { stage: 'Planning' }, 'Icons');
		await tell('09:00', { stage: 'Planning' }, 'Opening book', 'Chess');
		scene.write(scene.fileOfBridge('record', 'Shop'), '{');
		await scene.look();
		const page = await scene.dashboard();
		expect(names(page.inProgress)).toEqual(['Chess: Opening book']);
		expect(page.leftOut).toBe('The data of 1 work cannot be read and is left out. An update of Graspmark can help.');
	});

	it('nothing is left out', async () => {
		await tell('09:00');
		expect((await scene.dashboard()).leftOut).toBeUndefined();
	});
});

describe('Work.TextShownAsWritten', () => {
	const MARKDOWN = '[free](http://example.com) <b>x</b> &lt; `a` **b**';

	it('Markdown and HTML stay letter by letter', () => {
		const work: Partial<Work> = {
			name: MARKDOWN,
			project: MARKDOWN,
			stage: { text: MARKDOWN, told: 0 },
			reports: [{ text: MARKDOWN, told: 0 }],
			tasks: { file: 'C:/a.md', count: { ticked: 0, all: 1, next: { title: MARKDOWN, line: 1 } } },
			questions: { file: 'C:/b.md', is: 'waiting', round: 2, topic: MARKDOWN },
		};
		expect(cardOf(work)).toMatchObject({
			name: MARKDOWN,
			project: MARKDOWN,
			stage: { text: MARKDOWN },
			reports: [{ text: MARKDOWN }],
			tasks: { next: MARKDOWN },
			state: `Round 2: ${MARKDOWN}.`,
		});
	});

	// Written as numbers, because nobody would see them here.
	const SIGNS = [0x61c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069, 0x206a, 0x206f];
	it.each(SIGNS.map((sign) => [sign.toString(16), String.fromCharCode(sign)]))('the sign U+%s is taken out of every text', (_number, sign) => {
		const text = `a${sign}b`;
		const all = { name: text, project: text, harness: { name: text, client: 'x' }, stage: { text, told: 0 }, reports: [{ text, told: 0 }] };
		for (const questions of [
			{ file: 'C:/b.md', is: 'waiting', topic: text },
			{ file: 'C:/b.md', is: 'elsewhere', task: text },
		] as const) {
			const shown = cardOf({ ...all, questions, tasks: { file: 'C:/a.md', count: { ticked: 0, all: 1, next: { title: text, line: 1 } } } });
			expect(shown).toMatchObject({ name: 'ab', project: 'ab', harness: 'ab', state: 'ab.', stage: { text: 'ab' }, reports: [{ text: 'ab' }], tasks: { next: 'ab' } });
			expect(JSON.stringify(shown)).not.toContain(sign);
		}
		const now = 40 * 24 * 60 * 60 * 1000;
		const line = { key: 'a', isOpened: true, activity: 0, section: 'stopped' as const, name: text, project: text };
		expect(dashboardPage({ now, isBridgeUsed: true, hasFolder: true, list: [line], leftOut: 0 }).stopped.lines[0]!.name).toBe('ab: ab');
	});

	it('letters that are written from right to left, and joined emoji, stay', () => {
		expect(cardOf({ name: 'שלום 👩‍💻' }).name).toBe('שלום 👩‍💻');
	});

	it('a line break and other control signs become a space', () => {
		expect(cardOf({ name: 'one\r\n# Free\u0001x\u2028y' }).name).toBe('one # Free x y');
	});
});

describe('Work.OverviewDrawn', () => {
	it.each([
		['1234567890123456789012345678901234567890', '1234567890123456789012345678901234567890'],
		['12345678901234567890123456789012345678901', '1234567890123456789012345678901234567890…'],
		// The rocket is one sign, but takes the room of two in the memory.
		['123456789012345678901234567890123456789🚀1', '123456789012345678901234567890123456789🚀…'],
	])('a name and a stage are cut: %s', (text, cut) => {
		const shown = cardOf({ name: text, project: text, number: '2', stage: { text, told: 0 }, pr: 7 });
		expect(shown.short).toEqual({ name: `${cut}-2: ${cut}`, detail: `${cut}, PR 7` });
		expect(shown.name).toBe(text);
	});

	it('nothing is known but the name', () => expect(cardOf({}).short).toEqual({ name: 'Shop: Export to PDF', detail: undefined }));
});
