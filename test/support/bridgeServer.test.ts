/** The parts of the listener that the rule in Bridge.feature does not show: its answers, its limits and its start. */
import { once } from 'node:events';
import { promises, writeFileSync } from 'node:fs';
import { connect, Server, type Socket } from 'node:net';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROTOCOL } from '../../src/bridgeMessages.ts';
import { isPagePath, isWholePath } from '../../src/bridgeServer.ts';
import { FocusTime, listenUntilStopped } from '../../src/bridgeWindow.ts';
import { ask, FalseWindow, rightHeaders, type Sent } from './falseWindow.ts';

/** Long enough for each request here, and short enough to wait for. */
const SHORT = { request: 150, answer: 150 };
/** A connection that is not cut would last longer than the test may. */
const CUT_MS = 2000;

let window: FalseWindow;
beforeEach(() => {
	window = new FalseWindow();
});
afterEach(() => {
	vi.restoreAllMocks();
	window.end();
});

const askFor = (name: string, body: unknown, more: Sent = {}) => {
	const { port, token } = window.file;
	return ask(port, name, { body: JSON.stringify(body), ...more, headers: { ...rightHeaders(token), ...more.headers } });
};

describe('the answers of a window', () => {
	beforeEach(() => window.start());

	it('name its folders, its last focus and the protocol, whatever the bridge sends', async () => {
		const hello = { protocol: PROTOCOL, folders: window.folders(), lastFocus: 4711 };
		expect((await askFor('hello', {})).answer).toEqual(hello);
		expect((await askFor('hello', undefined, { body: 'of a later version' })).answer).toEqual(hello);
	});

	it('say whether it has unsaved changes, also of a file that is gone', async () => {
		const path = window.path('questions.md');
		expect((await askFor('unsaved', { path })).answer).toEqual({ isUnsaved: false });
		window.reaction = () => true;
		expect((await askFor('unsaved', { path })).answer).toEqual({ isUnsaved: true });
	});

	it('come before the end of a sound', async () => {
		const path = window.write('questions.md');
		window.reaction = () => new Promise(() => undefined);
		for (const name of ['finished', 'signal']) {
			expect((await askFor(name, { path })).answer).toEqual({ is: 'asked' });
			await vi.waitFor(() => expect(window.asked).toContain(`${name} ${path.replace(/^[A-Z](?=:)/, (drive) => drive.toLowerCase())}`));
		}
	});

	it.each<[string, string, Sent]>([
		['another method', 'open', { method: 'PUT' }],
		['the form of a web page', 'open', { headers: { 'Content-Type': 'text/plain' } }],
		['no known name', 'close', {}],
		['a name that every object has', 'constructor', {}],
		['a body that is not whole', 'open', { body: '{ "path": "' }],
		['a body without an object', 'open', { body: 'null' }],
		['a path that is no text', 'open', { body: '{ "path": ["a.md"] }' }],
		['a long body', 'open', { body: JSON.stringify({ path: `C:\\${'a'.repeat(17_000)}.md` }) }],
	])('refuse a request with %s', async (_what, name, sent) => {
		const { status, answer } = await askFor(name, { path: window.write('questions.md') }, sent);
		expect({ status, answer }).toEqual({ status: 400, answer: { refused: 'request' } });
		expect(window.asked).toEqual([]);
	});

	it('refuse a folder', async () => {
		expect((await askFor('open', { path: window.folder })).answer).toEqual({ refused: 'path' });
		await promises.mkdir(window.path('folder.md'));
		expect((await askFor('open', { path: window.path('folder.md') })).answer).toEqual({ refused: 'missing' });
		expect(window.asked).toEqual([]);
	});
});

describe('a path', () => {
	it.each([
		['C:\\Shop\\a.md', 'win32', true, true],
		['c:/Shop/A.MD', 'win32', true, true],
		['/home/me/a.md', 'linux', true, true],
		['a.md', 'win32', false, false],
		['\\Shop\\a.md', 'win32', false, false],
		['C:a.md', 'win32', false, false],
		['C:\\Shop\\a.txt', 'win32', false, false],
		['C:\\Shop\\a.txt:b.md', 'win32', false, true],
		['C:\\Shop\\a.txt\0.md', 'win32', false, true],
		['\\\\server\\share\\a.md', 'win32', false, true],
		['//server/share/a.md', 'win32', false, true],
		['\\\\?\\UNC\\server\\share\\a.md', 'win32', false, true],
		['//server/share/a.md', 'linux', false, true],
		['a.md', 'linux', false, false],
		['file:///C:/Shop/a.md', 'win32', false, false],
	])('%j on %s: a page is %s, to compare is %s', (path, platform, isPage, isWhole) => {
		expect(isPagePath(path, platform)).toBe(isPage);
		expect(isWholePath(path, platform)).toBe(isWhole);
	});
});

describe('a connection', () => {
	const open = async (): Promise<Socket> => {
		const socket = connect(window.file.port, '127.0.0.1');
		// Windows can report the cut as an error.
		socket.on('error', () => undefined);
		await once(socket, 'connect');
		return socket;
	};
	/** What came until the window has cut the connection. */
	const untilCut = async (socket: Socket): Promise<string> => {
		let text = '';
		socket.on('data', (part) => (text += part.toString()));
		await once(socket, 'close', { signal: AbortSignal.timeout(CUT_MS) });
		return text;
	};
	const HEAD = 'POST /open HTTP/1.1\r\nContent-Type: application/json\r\n';

	it.each([
		['sends nothing', ''],
		['stops in the headers', HEAD],
	])('that %s is cut', async (_what, text) => {
		await window.start(SHORT);
		const socket = await open();
		socket.write(text);
		await untilCut(socket);
	});

	it('that stops in the body is cut', async () => {
		await window.start(SHORT);
		const { port, token } = window.file;
		const socket = await open();
		socket.write(`${HEAD}Host: 127.0.0.1:${port}\r\nAuthorization: Bearer ${token}\r\nContent-Length: 100\r\n\r\n{`);
		await untilCut(socket);
		expect(window.asked).toEqual([]);
	});

	it('is cut when the page does not come', async () => {
		await window.start({ request: CUT_MS, answer: 150 });
		window.reaction = () => new Promise(() => undefined);
		await expect(askFor('open', { path: window.write('questions.md') })).rejects.toMatchObject({ code: 'ECONNRESET' });
		expect(window.asked).toHaveLength(1);
	});

	it('may last longer while the window opens the page', async () => {
		await window.start({ request: 400, answer: CUT_MS });
		window.reaction = () => new Promise((resolve) => setTimeout(resolve, 500));
		expect((await askFor('open', { path: window.write('questions.md') })).answer).toEqual({ is: 'opened' });
	});

	it('without the key is ended at once, and its body is not awaited', async () => {
		await window.start();
		const socket = await open();
		socket.write(`${HEAD}Host: 127.0.0.1:${window.file.port}\r\nContent-Length: 1000000000\r\n\r\n{`);
		expect(await untilCut(socket)).toMatch(/^HTTP\/1\.1 401 /);
	});

	it('does not stay open after an answer', async () => {
		await window.start();
		const { port, token } = window.file;
		const socket = await open();
		const head = HEAD.replace('open', 'hello');
		socket.write(`${head}Host: 127.0.0.1:${port}\r\nAuthorization: Bearer ${token}\r\nConnection: keep-alive\r\nContent-Length: 0\r\n\r\n`);
		expect(await untilCut(socket)).toMatch(/^HTTP\/1\.1 200 /);
	});

	it('is cut when the window closes', async () => {
		await window.start();
		const socket = await open();
		// After this answer, the window has seen the first connection too.
		await askFor('hello', {});
		window.closeWindow();
		await untilCut(socket);
	});

	it('comes only through the one address of this computer', async () => {
		await window.start();
		// Whoever listens on all addresses answers here too.
		const socket = connect(window.file.port, '127.0.0.2');
		const [error] = await once(socket, 'error');
		expect(error).toMatchObject({ code: 'ECONNREFUSED' });
	});
});

describe('the listener of the extension', () => {
	const start = () => {
		const log = vi.fn<(line: string) => void>();
		return { log, ...listenUntilStopped(window, window.folder, log) };
	};

	it('listens until the extension stops', async () => {
		const { started, stop, log } = start();
		await started;
		const { port } = window.file;
		expect(await askFor('hello', {})).toMatchObject({ status: 200 });
		stop();
		expect(window.windowFiles()).toEqual([]);
		await expect(ask(port, 'hello', {})).rejects.toMatchObject({ code: 'ECONNREFUSED' });
		expect(log).not.toHaveBeenCalled();
	});

	it('is closed also when the extension stops during the start', async () => {
		const listen = vi.spyOn(Server.prototype, 'listen');
		const { started, stop } = start();
		stop();
		await started;
		expect(window.windowFiles()).toEqual([]);
		expect(listen.mock.contexts.map((server) => (server as Server).listening)).toEqual([false]);
	});

	it('that cannot start ends nothing, and the log names no path', async () => {
		writeFileSync(window.folder, '');
		const { started, stop, log } = start();
		await started;
		stop();
		expect(log.mock.calls).toEqual([[expect.stringMatching(/^Graspmark: Claude cannot open pages here \((EEXIST|ENOTDIR)\)$/)]]);
	});
});

describe('the last focus of a window', () => {
	beforeEach(() => void vi.useFakeTimers({ now: 1000 }));
	afterEach(() => void vi.useRealTimers());

	it('is now while the window has it, and then the time at which it lost it', () => {
		const focus = new FocusTime(true);
		vi.setSystemTime(2000);
		expect(focus.last).toBe(2000);
		focus.changed(false);
		vi.setSystemTime(3000);
		focus.changed(false);
		expect(focus.last).toBe(2000);
		focus.changed(true);
		expect(focus.last).toBe(3000);
	});

	it('is 0 when the window never had it', () => {
		const focus = new FocusTime(false);
		focus.changed(false);
		expect(focus.last).toBe(0);
	});
});

describe('the start of a window', () => {
	it('is told as failed when its file cannot be written, and nothing listens', async () => {
		// A file stands where the folder should be.
		writeFileSync(window.folder, '');
		const listen = vi.spyOn(Server.prototype, 'listen');
		await window.start();
		expect(window.listener).toEqual({ isListening: false, code: expect.stringMatching(/^(EEXIST|ENOTDIR)$/) });
		expect(listen.mock.contexts.map((server) => (server as Server).listening)).toEqual([false]);
	});

	it('works although another program has the file open for a moment', async () => {
		const rename = promises.rename;
		vi.spyOn(promises, 'rename')
			.mockRejectedValueOnce(Object.assign(new Error('busy'), { code: 'EPERM' }))
			.mockImplementation(rename);
		await window.start();
		expect(window.listener).toMatchObject({ isListening: true });
		expect(window.windowFiles()).toHaveLength(1);
	});

	it('leaves no half file when it fails', async () => {
		vi.spyOn(promises, 'rename').mockRejectedValue(Object.assign(new Error('full'), { code: 'ENOSPC' }));
		await window.start();
		expect(window.listener).toEqual({ isListening: false, code: 'ENOSPC' });
		expect(await promises.readdir(join(window.folder, 'windows'))).toEqual([]);
	});
});
