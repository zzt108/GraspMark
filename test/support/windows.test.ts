/** The search for a window of VS Code and the requests to it, where the rules in Bridge.feature do not show them. */
import { existsSync, promises, rmSync } from 'node:fs';
import { join, sep } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bridgeFolder, type Outside } from '../../src/bridge/outside.ts';
import { openWindows, windowFor, type OpenWindow } from '../../src/bridge/openWindows.ts';
import { windowsOf } from '../../src/bridge/windows.ts';
import { PROTOCOL } from '../../src/bridgeMessages.ts';
import { pathForm } from '../../src/questionPlaces.ts';
import { endedProcess, FalseWindow, StrangeWindow, writeWindowFile } from './falseWindow.ts';

/** Nobody answers in this time, or the answer is there long before. */
const SHORT_MS = 150;
const LONG_MS = 5000;
const HELLO = { protocol: PROTOCOL, folders: [], lastFocus: 1 };

let window: FalseWindow;
let outside: Outside;
let file: string;
const started: StrangeWindow[] = [];
beforeEach(() => {
	window = new FalseWindow();
	file = window.write('questions.md');
	const environment = { GRASPMARK_HOME: window.folder };
	outside = { environment, home: 'nowhere', program: 'bridge.js', now: Date.now, pause: async () => undefined };
	expect(bridgeFolder(outside)).toBe(window.folder);
});
afterEach(() => {
	vi.restoreAllMocks();
	for (const strange of started.splice(0)) strange.end();
	window.end();
});

const windows = (answer = LONG_MS, page = LONG_MS) => windowsOf(outside, { answer, page });
async function strange(answers: ConstructorParameters<typeof StrangeWindow>[0], pid?: number): Promise<StrangeWindow> {
	const one = new StrangeWindow(answers);
	started.push(one);
	return one.start(window.folder, pid);
}

describe('a page', () => {
	it('is opened by the real listener', async () => {
		await window.start();
		expect(await windows().open(file)).toEqual({ is: 'opened' });
		expect(window.asked).toEqual([`open ${pathForm(file)}`]);
	});

	it('may take longer than any other answer', async () => {
		await window.start();
		window.reaction = () => new Promise((resolve) => setTimeout(resolve, 1200));
		expect(await windows(1000).open(file)).toEqual({ is: 'opened' });
	});

	it('is told as failed when VS Code cannot open it, or the file is gone', async () => {
		await window.start();
		window.reaction = () => {
			throw new Error('secret');
		};
		expect(await windows().open(file)).toEqual({ is: 'failed' });
		rmSync(file);
		expect(await windows().open(file)).toEqual({ is: 'failed' });
	});

	it.each(['cut', 'half', 'nothing', '{"is"', 'null', { is: 'asked' }])('is told as failed when the answer is %j', async (open) => {
		await strange({ hello: HELLO, open });
		expect(await windows(LONG_MS, SHORT_MS).open(file)).toEqual({ is: 'failed' });
	});
});

describe('a text that is not saved', () => {
	it('is noticed in any window', async () => {
		await window.start();
		await strange({ hello: { ...HELLO, folders: [window.path('.')], lastFocus: 9999 }, unsaved: { isUnsaved: false } });
		expect(await windows().hasUnsaved(file)).toBe(false);
		window.reaction = () => true;
		expect(await windows().hasUnsaved(file)).toBe(true);
	});

	// Else `finish` would say for ever that the user has not saved a correction.
	it('is noticed for a file on a server, and nobody contacts the server', async () => {
		await window.start();
		// It never asks the system, also not when the listener is broken.
		const stat = vi.spyOn(promises, 'stat').mockRejectedValue(new Error());
		const path = `${sep}${sep}server${sep}share${sep}questions.md`;
		expect(await windows().hasUnsaved(path)).toBe(false);
		window.reaction = () => true;
		expect(await windows().hasUnsaved(path)).toBe(true);
		expect(window.asked).toEqual(Array(2).fill(`unsaved ${pathForm(path)}`));
		expect(await windows().open(path)).toEqual({ is: 'failed' });
		expect(stat).not.toHaveBeenCalled();
		expect(window.asked).toHaveLength(2);
	});

	it('is not there without a window, also when one has just ended', async () => {
		expect(await windows().hasUnsaved(file)).toBe(false);
		(await strange({}, endedProcess())).end();
		expect(await windows(SHORT_MS).hasUnsaved(file)).toBe(false);
	});

	// Else `finish` would write over an answer of the user.
	it.each(['cut', 'null', { refused: 'failed' }, { isUnsaved: 'no' }])(
		'cannot be ruled out when a window answers %j',
		async (unsaved) => {
			await strange({ hello: HELLO, unsaved });
			expect(await windows().hasUnsaved(file)).toBe(true);
		},
	);

	it.each(['half', 'nothing'])('cannot be ruled out when a window greets and then answers %j', async (unsaved) => {
		await strange({ hello: HELLO, unsaved });
		// Long enough for the greeting, also on a slow computer.
		expect(await windows(500).hasUnsaved(file)).toBe(true);
	});
});

describe.each([
	['the sound of finished work', 'playFinished', 'finished'],
	['the signal of a new question', 'playSignal', 'signal'],
] as const)('%s', (_what, play, name) => {
	it('is asked of the one window that has the project', async () => {
		await window.start();
		const other = await strange({ hello: { ...HELLO, lastFocus: 9999 }, [name]: { is: 'asked' } });
		expect(await windows()[play](file)).toBe(true);
		await vi.waitFor(() => expect(window.asked).toEqual([`${name} ${pathForm(file)}`]));
		expect(other.asked).toEqual(['hello']);
	});

	it('is not there without a window', async () => {
		expect(await windows()[play](file)).toBe(false);
	});

	it.each(['cut', 'null', 'half', 'nothing', { refused: 'request' }])('is not there when the window answers %j', async (answer) => {
		await strange({ hello: HELLO, [name]: answer });
		// Long enough for the greeting, also on a slow computer.
		expect(await windows(500)[play](file)).toBe(false);
	});
});

describe('the small file of a window', () => {
	const WINDOW = { port: 9, token: 'a', pid: process.pid };

	it.each([
		['is empty', ''],
		['is half written', '{ "port": 1'],
		['holds no object', 'null'],
		['has no port', { ...WINDOW, port: undefined }],
		['has an impossible port', { ...WINDOW, port: 70_000 }],
		['has a key that no header can hold', { ...WINDOW, token: 'a\nb' }],
		// `process.kill` would ask for whole groups of processes.
		['names no process', { ...WINDOW, pid: 0 }],
		['names a group of processes', { ...WINDOW, pid: -1 }],
	])('that %s is left out and stays, and the others count', async (_what, content) => {
		const damaged = writeWindowFile(window.folder, 'damaged.json', content);
		await window.start();
		expect(await windows().open(file)).toEqual({ is: 'opened' });
		expect(existsSync(damaged)).toBe(true);
	});

	it('that is still being written does not count, nor does a folder', async () => {
		const { file: path } = await strange({ hello: HELLO });
		const { port } = started[0]!;
		rmSync(path);
		const temporary = writeWindowFile(window.folder, 'new-1', { ...WINDOW, port });
		writeWindowFile(join(window.folder, 'windows', 'folder.json'), 'a', '');
		expect(await windows(SHORT_MS).open(file)).toEqual({ is: 'no window' });
		expect(started[0]!.asked).toEqual([]);
		expect(existsSync(temporary)).toBe(true);
	});

	it.each([
		['ESRCH', false],
		['EPERM', true],
		['EINVAL', true],
	])('of a window without an answer, when the system says %s: stays is %s', async (code, stays) => {
		const { file: path } = await strange({ hello: 'cut' }, 4711);
		const kill = vi.spyOn(process, 'kill').mockImplementation(() => {
			throw Object.assign(new Error(), { code });
		});
		expect(await windows().open(file)).toEqual({ is: 'no window' });
		expect(kill.mock.calls).toEqual([[4711, 0]]);
		expect(existsSync(path)).toBe(stays);
	});

	it('stays when another program has the port or the number of the process now', async () => {
		const answers = ['<html>', 'null', {}, { ...HELLO, folders: 'C:\\Git' }, { ...HELLO, folders: [1] }, { ...HELLO, protocol: '1' }];
		const files = await Promise.all(answers.map(async (hello) => (await strange({ hello })).file));
		expect(await windows().open(file)).toEqual({ is: 'no window' });
		expect(files.filter((path) => !existsSync(path))).toEqual([]);
	});

	it('of many silent windows costs the time only once', async () => {
		for (let count = 0; count < 10; count++) await strange({ hello: 'nothing' });
		const start = Date.now();
		expect(await openWindows(outside, 200)).toEqual([]);
		expect(Date.now() - start).toBeLessThan(1500);
	});
});

describe('the window for a file', () => {
	const open = (lastFocus: number, ...folders: string[]): OpenWindow => ({
		...{ protocol: PROTOCOL, folders, lastFocus },
		file: { port: 1, token: '', pid: 1 },
	});

	it.each([
		['the longest of several folders in one window', [open(1, 'C:\\Git\\Shop\\.doc', 'D:\\a'), open(2, 'C:\\Git\\Shop')], 0],
		['a whole drive', [open(2, 'D:\\'), open(1, 'C:\\')], 1],
		['a folder that is longer and does not hold the file', [open(1, 'C:\\Git'), open(2, 'C:\\Git\\Shop\\source\\editor')], 0],
		['a window without a folder', [open(1), open(2)], 1],
		['a window that never had the focus', [open(0), open(1)], 1],
	])('%s', (_what, all, index) => {
		expect(windowFor('C:\\Git\\Shop\\.doc\\Shop-dialogue.md', all)).toBe(all[index]);
	});

	it('is none without windows', () => {
		expect(windowFor('C:\\a.md', [])).toBeUndefined();
	});
});
