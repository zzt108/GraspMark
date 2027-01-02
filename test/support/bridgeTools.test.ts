/** What Claude reads of the bridge: the instructions, the tools and their answers, also from the real program. */
import { spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pathForm } from '../../src/questionPlaces.ts';
import { type Answer, BridgeClient } from './bridgeClient.ts';
import { BridgeOnDisk, READ, roundText, WAITING } from './bridgeOnDisk.ts';
import { runIn, VERSION, writeBridge, writeEngine } from './bridgeProgram.ts';
import { block } from './diagramTexts.ts';
import { FalseWindow } from './falseWindow.ts';

/** Claude Code cuts the instructions, and the description of a tool that is loaded at the start, behind so many signs. */
const CUT = 4096;

let disk: BridgeOnDisk;
let claude: BridgeClient;
beforeEach(() => {
	disk = new BridgeOnDisk();
	claude = new BridgeClient();
});
afterEach(async () => {
	await claude.close();
	disk.close();
});

const PLACE = { work: 'Icons', headingPattern: '{work}, round {n}' };
const place = (more: object = {}) => claude.call('place', { folder: disk.project, ...PLACE, ...more });

/** The command that an answer names, on a line of its own. */
const commandIn = ({ says }: Answer) => /^node ".*" wait ".*"( --after-pause)?$/m.exec(says)?.[0];

/** Claude places a round, writes it and hands it over. */
async function handOver(): Promise<{ file: string; handed: Answer }> {
	const placed = await place();
	const file = /^file: (.*)$/m.exec(placed.says)![1]!;
	const heading = /exactly "(.*)",/.exec(placed.says)![1]!;
	writeFileSync(file, roundText(`${heading}the colours`));
	return { file, handed: await claude.call('hand_over', { file }) };
}

/** The same, and Claude has read the answers. */
async function takeRound(): Promise<string> {
	const { file } = await handOver();
	disk.send(file);
	expect(await claude.call('take', { file })).toMatchObject({ is: 'taken' });
	return file;
}

describe('what Claude learns at the start', () => {
	beforeEach(() => claude.connect(disk));

	it('is not cut', async () => {
		expect(claude.instructions).toContain('hand_over');
		expect(claude.instructions.length).toBeLessThan(CUT);
		for (const { name, description } of await claude.tools()) {
			expect(description, name).toBeTruthy();
			expect(description!.length, name).toBeLessThan(CUT);
		}
	});

	it('names every tool in the instructions, because Claude sees the descriptions only when it looks for them', async () => {
		const names = (await claude.tools()).map(({ name }) => name);
		expect(names).toEqual(['settings', 'place', 'hand_over', 'take', 'elsewhere', 'finish', 'progress']);
		for (const name of names) expect(claude.instructions).toContain(`"${name}"`);
	});

	it('allows only `take` a long answer', async () => {
		const longer = (await claude.tools()).filter(({ _meta }) => _meta).map(({ name, _meta }) => [name, _meta]);
		expect(longer).toEqual([['take', { 'anthropic/maxResultSizeChars': 500_000 }]]);
	});
});

describe('reports of a work', () => {
	beforeEach(() => claude.connect(disk));

	it('are asked for in the instructions and in the description of `progress`', async () => {
		const progress = (await claude.tools()).find(({ name }) => name === 'progress')!;
		for (const text of [claude.instructions, progress.description!]) {
			expect(text).toMatch(/about every 5 minutes/);
			expect(text).toContain('"report"');
			expect(text).toContain('"minutesLeft"');
		}
	});

	it('are kept by the tool, and its answer gives the end and their number, not their texts', async () => {
		const { says } = await claude.call('progress', { folder: disk.project, work: 'Icons', report: 'Task 1 is done', minutesLeft: 20 });
		expect(says).toMatch(/^expected end: \d{4}-\d\d-\d\d \d\d:\d\d$/m);
		expect(says).toMatch(/^reports: 1$/m);
		expect(says).not.toContain('Task 1 is done');
		const record = JSON.parse(disk.records()[0]!.text);
		expect(record.reports).toMatchObject([{ text: 'Task 1 is done' }]);
		expect(record.end.at - record.end.told).toBe(20 * 60_000);
	});
});

describe('the next step in the answer', () => {
	beforeEach(() => claude.connect(disk));

	it('of `settings` says what a value means', async () => {
		const { is, says } = await claude.call('settings', { folder: disk.project });
		expect(is).toBe('settings');
		expect(says).toMatch(/^askInFile: whenUseful\. This means: .+/m);
		expect(says).toMatch(/^diagrams: plantuml\. This means: .+/m);
	});

	it('of `place` is to write the round, with the beginning of the heading', async () => {
		const { is, says } = await place({ pr: 25 });
		expect(is).toBe('free');
		expect(says).toContain(`file: ${disk.path(1)}\nround: 1\nThe heading begins with exactly "# PR 25, round 1: ",`);
		expect(says).toMatch(/Next: Replace the whole text.*"hand_over", with "minutesAfter".*\. While it is your turn/);
	});

	it('of `place` is to ask again when the work is unknown', async () => {
		await handOver();
		const { is, says } = await place({ work: 'Sounds' });
		expect(is).toBe('unknown');
		expect(says).toContain(`- the work "Icons", round 1: ${disk.path(1)}`);
		expect(says).toMatch(/Next: Call "place" again.*"isNew"/);
	});

	it('of `place` is to tell the user who has the lower files', async () => {
		await handOver();
		const { says } = await place({ work: 'Sounds', isNew: true });
		expect(says).toContain(`file: ${disk.path(2)}`);
		expect(says).toMatch(/^- .*Shop-dialogue\.md belongs to the work "Icons"\. Last change: \d{4}-\d\d-\d\d \d\d:\d\d\.$/m);
		expect(says).toMatch(/Tell the user in the chat which files/);
	});

	it('of `place` for a round that is not over is `hand_over`, the command, `take`, and the command after a pause', async () => {
		const { says } = await place();
		const file = /^file: (.*)$/m.exec(says)![1]!;
		writeFileSync(file, roundText('# Icons, round 1: the colours'));
		expect(await place()).toMatchObject({ is: 'waiting', says: expect.stringMatching(/Next: .*call "hand_over", with "minutesAfter": .*\.$/) });
		const command = commandIn(await claude.call('hand_over', { file }));
		const again = await place();
		expect([again.is, commandIn(again)]).toEqual(['waiting', command]);
		disk.send(file);
		expect(await place()).toMatchObject({ is: 'answered', says: expect.stringMatching(/Next: .*Call "take" now\.$/) });
		await claude.call('take', { file });
		disk.pauseAnswer(file);
		const paused = await place();
		expect([paused.is, commandIn(paused)]).toEqual(['paused', `${command} --after-pause`]);
	});

	it('of `hand_over` is to tell the user, and the command', async () => {
		const { file, handed } = await handOver();
		expect(handed.is).toBe('opened');
		expect(handed.says).toMatch(/Next: Say in the chat that questions wait/);
		expect(commandIn(handed)).toBeDefined();
		disk.falseWindows.isOpen = false;
		const unseen = await claude.call('hand_over', { file });
		expect(unseen.is).toBe('no window');
		expect(unseen.says).toMatch(/Next: Say in the chat that the user has to open the file/);
		expect(commandIn(unseen)).toBe(commandIn(handed));
	});

	it.each([
		[{ is: 'failed' }, 'VS Code did not show the file.', 'has to open the file'],
		[{ is: 'other protocol', update: 'bridge' }, 'these tools are older', 'a new Claude session'],
		[{ is: 'other protocol', update: 'Graspmark' }, 'Graspmark there is older', 'Graspmark needs an update'],
	] as const)('of `hand_over` names the reason and the way out when the window says %j', async (opening, reason, wayOut) => {
		disk.falseWindows.open = async () => opening;
		const { handed } = await handOver();
		expect(handed.is).toBe(opening.is);
		expect(handed.says).toContain(reason);
		expect(handed.says).toContain(wayOut);
		expect(commandIn(handed)).toBeDefined();
	});

	it('of `hand_over` is to correct the file, with each reason', async () => {
		await place();
		writeFileSync(disk.path(1), '# Something\n');
		const { is, says } = await claude.call('hand_over', { file: disk.path(1) });
		expect(is).toBe('refused');
		expect(says.match(/^- .*/gm)).toEqual([
			expect.stringContaining('It has to begin with "# Icons, round 1: "'),
			expect.stringContaining('no done box'),
		]);
		expect(says).toMatch(/Next: .*correct the file/);
	});

	it('of `take` is the command, in front of the text that the user has sent', async () => {
		const { file, handed } = await handOver();
		expect(await claude.call('take', { file })).toMatchObject({ is: 'paused', texts: [] });
		disk.send(file);
		const sent = readFileSync(file, 'utf8');
		const taken = await claude.call('take', { file });
		expect(taken).toMatchObject({ is: 'taken', texts: [sent] });
		expect(taken.says).toMatch(/^round: 1$/m);
		expect(commandIn(taken)).toBe(commandIn(handed));
	});

	it('of `take` names the answer and the remark of each step', async () => {
		await place();
		const step = (name: string, ok: string, other: string, below = '') =>
			`## ${name}\n\nYou see it. <!-- graspmark:expect -->\n\n- [${ok}] OK <!-- graspmark:ok -->\n- [${other}] Else <!-- graspmark:other -->\n${below}\n`;
		const steps = [step('One', 'x', ' '), step('Two', ' ', 'x', '\nIt is red.\nAnd big.\n'), step('Three', ' ', ' '), step('Four', 'x', 'x')];
		writeFileSync(disk.path(1), roundText('# Icons, round 1: a check').replace('- [ ] yes', `${steps.join('')}- [ ] yes`));
		disk.send(disk.path(1), 'no');
		const { says } = await claude.call('take', { file: disk.path(1) });
		expect(says).toContain('- "One": ok\n- "Two": other: the user has seen something else\n  Remark:\n  It is red.\n  And big.\n- "Three": open');
		expect(says).toMatch(/^- "Four": both: .*ask what holds$/m);
	});

	it.each(['take', 'elsewhere', 'finish'])('of `%s` is `place` when the file holds other questions', async (tool) => {
		const file = await takeRound();
		writeFileSync(file, roundText('# Sounds, round 7: the bell'));
		const more = { take: {}, elsewhere: { where: 'the chat', task: 'answer' }, finish: { outcome: 'Done.', stillOpen: [] } }[tool];
		expect(await claude.call(tool, { file, ...more })).toMatchObject({ is: 'replaced', says: expect.stringMatching(/Next: .*Call "place"/) });
	});

	it('of `elsewhere` is to write the task into the chat too, while the command goes on', async () => {
		const file = await takeRound();
		const asked = { file, where: 'the terminal', task: 'start the trial' };
		const written = await claude.call('elsewhere', asked);
		expect(written.is).toBe('written');
		expect(written.says).toContain('The user hears the signal');
		expect(written.says).toMatch(/Next: Write the task into the chat too.*goes on, so do not start it again.*"take" again/);
		expect(commandIn(written)).toBeUndefined();
		disk.falseWindows.isOpen = false;
		expect((await claude.call('elsewhere', asked)).says).toContain('there was no signal');
	});

	it.each([
		['elsewhere', { where: 'the terminal', task: 'start the trial' }],
		['finish', { outcome: 'Merged.', stillOpen: [] }],
	])('of `%s` is `take` for a correction, and the command for a pause', async (tool, more) => {
		const file = await takeRound();
		disk.pauseAnswer(file);
		const paused = await claude.call(tool, { file, ...more });
		expect(paused).toMatchObject({ is: 'paused', says: expect.stringContaining('wait for the next "Send"') });
		expect(commandIn(paused)).toMatch(/ --after-pause$/);
		disk.send(file, 'no');
		expect(await claude.call(tool, { file, ...more })).toMatchObject({ is: 'answered', says: expect.stringContaining('Call "take" now') });
	});

	it('of `finish` covers both reasons of a pause', async () => {
		const file = await takeRound();
		disk.falseWindows.unsaved = () => true;
		const { is, says } = await claude.call('finish', { file, outcome: 'Merged.', stillOpen: [] });
		expect(is).toBe('paused');
		expect(says).toContain('Either the user is changing the answers, or a window of VS Code holds a change of this file that is not saved.');
		expect(says).toMatch(/there is nothing to send.*call "finish" again/);
	});

	it('of `finish` is to give the results in the chat', async () => {
		const file = await takeRound();
		const finished = await claude.call('finish', { file, outcome: 'Merged.', stillOpen: [] });
		expect(finished).toMatchObject({ is: 'finished', says: expect.stringMatching(/hears the sound.*\n\nNext: Give the results/) });
	});

	it('of `finish` names what is still open', async () => {
		const file = await takeRound();
		const refused = await claude.call('finish', { file, outcome: 'Merged.', stillOpen: ['the merge'] });
		expect(refused).toMatchObject({ is: 'refused', isError: false, says: expect.stringMatching(/the merge.*call "place"\.$/) });
	});

	it('of `place` and `take` reminds of `progress`', async () => {
		expect((await place()).says).toMatch(/Next: .*call "progress" about every 5 minutes.*if it has changed\./);
		const { file } = await handOver();
		disk.send(file);
		expect((await claude.call('take', { file })).says).toMatch(/call "progress" about every 5 minutes.*if it has changed\./);
	});

	it('of `progress` is to go on, with all that is recorded and the other works', async () => {
		const tell = (more: object) => claude.call('progress', { folder: disk.project, work: 'Icons', ...more });
		const first = await tell({ stage: 'Planning', pr: 25 });
		expect(first.is).toBe('recorded');
		expect(first.says).toMatch(/^recorded\nwork: Icons\npr: 25\nstage: Planning\n\nNext: Go on with the work\. While it is your turn, call "progress" about every 5 minutes.*if it has changed\.$/);
		const second = await tell({ work: 'Sounds' });
		expect(second.says).toContain('Other works that are recorded for this project:\n- the work "Icons", PR 25\n');
		expect(second.says).toMatch(/Next: .*the same piece of work under another name, call "progress" with the name "Sounds" and "done"/);
		expect(await tell({ done: true })).toMatchObject({ is: 'ended', isError: false });
		expect(await tell({ stage: '' })).toMatchObject({ is: 'refused', isError: false });
	});

	it('is the chat when a shell would change the path of the command', async () => {
		disk.outside.program = 'C:/$HOME/bridge.js';
		const { file, handed } = await handOver();
		expect(commandIn(handed)).toBeUndefined();
		expect(handed.says).toContain('Ask the user to write in the chat when the answers are sent, and call "take" then.');
		disk.send(file);
		expect((await claude.call('take', { file })).says).toContain('Ask the user to write in the chat after a correction');
	});
});

describe('an error', () => {
	beforeEach(() => claude.connect(disk));

	it('of the system is given in full, with the path', async () => {
		const { file } = await handOver();
		disk.send(file);
		chmodSync(file, 0o444);
		const { says, isError } = await claude.call('take', { file });
		chmodSync(file, 0o666);
		expect(says).toMatch(/^The bridge has failed: (EPERM|EACCES): .*Shop-dialogue\.md.*\n\nNext: Call the tool once more\./);
		expect(isError).toBe(true);
	});

	it('in the call names the argument, also one that does not exist', async () => {
		const wrong = await place({ is_new: true });
		expect(wrong.isError).toBe(true);
		expect(wrong.says).toContain('is_new');
		expect((await claude.call('finish', { file: disk.path(1), outcome: 'Merged.' })).says).toContain('stillOpen');
		expect(disk.memories()).toEqual([]);
	});
});

describe('the real program', () => {
	let window: FalseWindow;
	beforeEach(() => {
		window = new FalseWindow(disk.bridgeFolder);
	});
	afterEach(() => window.end());

	it('answers each tool, and its command tells of the answer', async () => {
		await window.start();
		await claude.start(disk);
		expect(claude.version).toBe(VERSION);
		expect(claude.instructions).not.toBe('');
		expect(await claude.call('settings', { folder: disk.project })).toMatchObject({ is: 'settings' });

		const { file, handed } = await handOver();
		expect(handed.is).toBe('opened');
		expect(window.asked).toEqual([`open ${pathForm(file)}`]);
		expect(readFileSync(file, 'utf8')).toContain(WAITING);
		disk.send(file);
		const { code, out } = await runIn('Git Bash', commandIn(handed)!, disk.home);
		expect(out).toMatch(/^answered: .*\n$/);
		expect(code).toBe(0);

		expect(await claude.call('take', { file })).toMatchObject({ is: 'taken' });
		expect(readFileSync(file, 'utf8')).toContain(READ);
		expect(await claude.call('elsewhere', { file, where: 'the chat', task: 'answer' })).toMatchObject({ is: 'written' });
		expect(await claude.call('progress', { folder: disk.project, work: 'Icons', stage: 'Merging' })).toMatchObject({ is: 'recorded' });
		expect(await claude.call('finish', { file, outcome: 'Merged.', stillOpen: [] })).toMatchObject({ is: 'finished' });
		expect(disk.records()).toEqual([]);
		expect(readFileSync(file, 'utf8')).toBe('> ✅ **FINISHED.**\n\n# Icons\n\nMerged.\n');
		expect(window.asked.map((what) => what.split(' ')[0])).toEqual(['open', 'signal', 'unsaved', 'finished']);
		expect(claude.errors).toBe('');
	});

	it('checks the diagrams of the file', async () => {
		await window.start();
		await claude.start(disk);
		await place();
		const round = roundText(`# Icons, round 1: the colours\n\n${block('@startuml', 'no plantuml', '@enduml')}`);
		writeFileSync(disk.path(1), round);
		// There is no engine yet.
		const unchecked = await claude.call('hand_over', { file: disk.path(1) });
		expect(unchecked.is).toBe('opened');
		expect(unchecked.says).toContain('\nThe diagram in line 4 was not checked: The diagram engine could not be loaded.\n');
		writeEngine(disk.outside.program);
		const refused = await claude.call('hand_over', { file: disk.path(1) });
		expect(refused.is).toBe('refused');
		// The first hand-over has put the state line and an empty line in front.
		expect(refused.says).toContain('\n- Line 7: Syntax Error?');
		expect(claude.errors).toBe('');
	});

	it('prints nothing but the protocol, and ends when its input ends', () => {
		const { program, environment } = disk.outside;
		writeBridge(program);
		expect(readFileSync(program, 'utf8').split('\n')[0]).toBe(`// Graspmark bridge ${VERSION}`);
		const hello = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } };
		const input = `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: hello })}\nno message\n`;
		const { status, stdout, stderr } = spawnSync(process.execPath, [program], { env: environment, input, encoding: 'utf8', windowsHide: true, timeout: 20_000 });
		const lines = stdout.trimEnd().split('\n');
		expect(lines).toHaveLength(1);
		expect(JSON.parse(lines[0]!)).toMatchObject({ id: 1, result: { serverInfo: { name: 'graspmark', version: VERSION } } });
		expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
	});
});
