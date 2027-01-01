/** Windows of VS Code for the tests: one with the real listener, whose VS Code only takes notes, and one that lies. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bridgeFolder } from '../../src/bridge/outside';
import { addressOf, HOST, keyHeader, type WindowFile } from '../../src/bridgeMessages';
import { type BridgeWindow, type Limits, type Listener, startBridgeServer } from '../../src/bridgeServer';

export interface Sent {
	method?: string;
	headers?: Record<string, string>;
	body?: string;
}

export interface Got {
	status: number;
	headers: Record<string, unknown>;
	/** As it came, to look for something that must not be in it. */
	text: string;
	answer: unknown;
}

export class FalseWindow implements BridgeWindow {
	private readonly base = mkdtempSync(join(tmpdir(), 'graspmark-window-'));
	/** The folder of the bridge, which stands for `~/.graspmark`. */
	readonly folder: string;
	/** What the window was asked to do, such as "open <path>". */
	readonly asked: string[] = [];
	/** What happens when the window is asked for something. */
	reaction: () => unknown = () => undefined;
	listener: Listener | undefined;

	/** `folder`: the folder of the bridge, if several windows share it. */
	constructor(folder?: string) {
		this.folder = folder ?? bridgeFolder({ environment: { GRASPMARK_HOME: join(this.base, 'graspmark') }, home: join(this.base, 'home') });
	}

	folders = () => [this.base];
	lastFocus = () => 4711;
	open = async (file: string) => void (await this.note(`open ${file}`));
	hasUnsaved = (file: string) => this.note(`unsaved ${file}`) === true;
	playFinished = async (file: string) => void (await this.note(`finished ${file}`));
	playSignal = async (file: string) => void (await this.note(`signal ${file}`));

	private note(what: string): unknown {
		this.asked.push(what);
		return this.reaction();
	}

	async start(limits?: Limits): Promise<void> {
		this.listener = await startBridgeServer(this, this.folder, limits);
	}

	closeWindow(): void {
		if (this.listener?.isListening) this.listener.close();
	}

	/** Also removes the files. */
	end(): void {
		this.closeWindow();
		rmSync(this.base, { recursive: true, force: true, maxRetries: 5 });
	}

	path(name: string): string {
		return join(this.base, name);
	}

	write(name: string, text = '# Questions\n'): string {
		mkdirSync(this.base, { recursive: true });
		writeFileSync(this.path(name), text);
		return this.path(name);
	}

	/** The small files of all windows, as the bridge finds them. */
	windowFiles(): { path: string; content: WindowFile }[] {
		const folder = join(this.folder, 'windows');
		return readdirSync(folder).map((name) => {
			const path = join(folder, name);
			return { path, content: JSON.parse(readFileSync(path, 'utf8')) as WindowFile };
		});
	}

	get file(): WindowFile {
		return this.windowFiles()[0]!.content;
	}
}

/** The first process of the system. A program without the rights of an administrator gets "access denied" for it. */
export const SYSTEM_PROCESS = process.platform === 'win32' ? 4 : 1;

/** Starts and ends a process of its own, and gives its number. */
export const endedProcess = (): number => spawnSync(process.execPath, ['--version'], { windowsHide: true }).pid;

/** Writes the small file of a window, and gives its path. */
export function writeWindowFile(folder: string, name: string, content: object | string): string {
	mkdirSync(join(folder, 'windows'), { recursive: true });
	const path = join(folder, 'windows', name);
	writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content));
	return path;
}

/**
 * Listens as a window does, and gives any answer: an object or a text as it is, or a fault. `cut` ends the connection,
 * `half` stops in the middle of the answer, and `nothing` lets the bridge wait.
 */
export class StrangeWindow {
	readonly asked: string[] = [];
	port = 0;
	/** The path of its small file. */
	file = '';
	private readonly server = createServer((message, response) => {
		const name = message.url!.slice(1);
		this.asked.push(name);
		const answer = this.answers[name];
		if (answer === undefined || answer === 'cut') response.destroy();
		else if (answer === 'half') response.writeHead(200, { 'Content-Length': 100 }).write('{');
		else if (answer !== 'nothing') response.end(typeof answer === 'string' ? answer : JSON.stringify(answer));
	});

	constructor(private readonly answers: Record<string, object | string | null | undefined>) {}

	/** `pid`: the process that its file names. */
	async start(folder: string, pid = process.pid): Promise<this> {
		await new Promise<void>((resolve) => this.server.listen(0, HOST, resolve));
		const { port } = this.server.address() as AddressInfo;
		this.port = port;
		this.file = writeWindowFile(folder, `${port}.json`, { port, token: 'a'.repeat(64), pid });
		return this;
	}

	end(): void {
		this.server.close();
		this.server.closeAllConnections();
	}
}

/** What the bridge sends, with the right key. */
export const rightHeaders = (token: string) => ({ Authorization: keyHeader(token), 'Content-Type': 'application/json' });

/** One request to a window, on a connection of its own. `headers` are all but those that every program has to send. */
export function ask(port: number, name: string, { method = 'POST', headers = {}, body = '' }: Sent): Promise<Got> {
	return new Promise((resolve, reject) => {
		const sent = request(
			{ host: HOST, port, path: `/${name}`, method, agent: false, headers: { Host: addressOf(port), 'Content-Length': Buffer.byteLength(body), ...headers } },
			(response) => {
				let text = '';
				response.setEncoding('utf8');
				response.on('data', (part: string) => (text += part));
				response.on('error', reject);
				response.on('end', () => resolve({ status: response.statusCode!, headers: response.headers, text, answer: JSON.parse(text) }));
			},
		);
		sent.on('error', reject);
		sent.end(body);
	});
}
