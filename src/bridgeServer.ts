/**
 * Listens for the bridge, so that Claude can open a page in this window. Only a request from this computer with the key
 * of this window gets through. Knows no VS Code: what the window can do comes from outside. Nothing here writes into a
 * log, and an answer holds neither a path nor the text of an error.
 */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import { promises, unlinkSync } from 'fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http';
import type { AddressInfo, Socket } from 'net';
import { join } from 'path';
import { withPatience } from './bridge/outside';
import {
	addressOf,
	type Answers,
	HOST,
	keyHeader,
	PROTOCOL,
	type Reason,
	type RequestName,
	WINDOW_FILE_END,
	type WindowFile,
	WINDOWS_FOLDER,
} from './bridgeMessages';
import { isUnsafe } from './linkTarget';
import { pathForm } from './questionPlaces';

/** What the listener asks of its window. Each path has the form in which VS Code gives it. */
export interface BridgeWindow {
	folders(): string[];
	/** The time in milliseconds; 0 if the window never had the focus. */
	lastFocus(): number;
	/** Shows the file as a formatted view. It fails when the page does not come. */
	open(file: string): Promise<void>;
	/** The path can lead to a server, so it may only be compared: asking the system for it would contact the server. */
	hasUnsaved(file: string): boolean;
	/** Plays the sound of finished work, as the settings of the user say. */
	playFinished(file: string): Promise<void>;
	/** Gives the signal for a new question, as the settings of the user say. */
	playSignal(file: string): Promise<void>;
}

/** How long a connection may last, in milliseconds. Then it is cut without an answer. */
export interface Limits {
	/** Until the whole request is there. Also a program without the key can use up this time. */
	request: number;
	/** From then on, while the window works. */
	answer: number;
}

export type Listener =
	/** `close` deletes the file at once, because a window that closes does not wait. */
	| { isListening: true; close(): void }
	/** The extension goes on without the bridge. `code` is the one of the system, and harmless in a log. */
	| { isListening: false; code: string };

const LIMITS: Limits = { request: 5000, answer: 10_000 };
/** The longest request in bytes. It holds only a path. */
const LONGEST = 16 * 1024;

const STATUS: Record<Reason, number> = { host: 403, origin: 403, key: 401, request: 400, path: 403, missing: 404, failed: 500 };

class RefusedRequest extends Error {
	constructor(readonly reason: Reason) {
		super(reason);
	}
}

const hashOf = (text: string) => createHash('sha256').update(text).digest();

/** Takes the same time wherever the first wrong sign is. The hashes have the same length, as `timingSafeEqual` needs it. */
const isSame = (one: string, other: string) => timingSafeEqual(hashOf(one), hashOf(other));

/** Whether it is the whole path of a Markdown file, also of one on a server. */
export const isWholePath = (path: string, platform: string) =>
	(platform === 'win32' ? /^([a-z]:[\\/]|[\\/]{2})/i : /^\//).test(path) && /\.md$/i.test(path);

/** Whether the path can be one of a page. It looks at the text alone: only asking Windows for a server contacts it. */
export const isPagePath = (path: string, platform: string) =>
	isWholePath(path, platform) && !isUnsafe(path, platform === 'win32');

const isFile = (path: string) => promises.stat(path).then((is) => is.isFile(), () => false);

/** The body of a request; nothing when it is too long. */
async function bodyOf(request: IncomingMessage): Promise<string | undefined> {
	const parts: Buffer[] = [];
	let length = 0;
	// Without the option, leaving the loop would cut the connection before the answer.
	for await (const part of request.iterator({ destroyOnReturn: false })) {
		length += part.length;
		if (length > LONGEST) return undefined;
		parts.push(part);
	}
	return Buffer.concat(parts).toString('utf8');
}

function pathIn(name: RequestName, body: string | undefined): string {
	let path: unknown;
	try {
		path = (JSON.parse(body ?? '') as { path?: unknown } | null)?.path;
	} catch {
		throw new RefusedRequest('request');
	}
	if (typeof path !== 'string') throw new RefusedRequest('request');
	// `unsaved` only compares the path. A refusal would mean for the bridge that the file may have unsaved changes.
	const isRight = name === 'unsaved' ? isWholePath : isPagePath;
	if (!isRight(path, process.platform)) throw new RefusedRequest('path');
	return pathForm(path);
}

/** What the headers tell. Nothing of the body is read before. */
function checkSender({ headers }: IncomingMessage, address: string, token: string): void {
	// A web page can give a name of its own the address of this computer. The browser then sends that name.
	if (headers.host !== address) throw new RefusedRequest('host');
	// Browsers send it with each `POST`, and no web page can leave it out.
	if (headers.origin !== undefined) throw new RefusedRequest('origin');
	if (!isSame(headers.authorization ?? '', keyHeader(token))) throw new RefusedRequest('key');
}

const NAMES: RequestName[] = ['hello', 'open', 'unsaved', 'finished', 'signal'];

function nameOf({ method, url, headers }: IncomingMessage): RequestName {
	const name = NAMES.find((known) => url === `/${known}`);
	const isJson = /^application\/json *(;|$)/i.test(headers['content-type'] ?? '');
	if (method !== 'POST' || !isJson || !name) throw new RefusedRequest('request');
	return name;
}

/** Begins the sound and does not wait for its end. An error that nobody catches would get into the log of VS Code. */
function begin(play: () => Promise<void>): { is: 'asked' } {
	setImmediate(() => void (async () => play())().catch(() => undefined));
	return { is: 'asked' };
}

async function answerOf(name: RequestName, body: string | undefined, window: BridgeWindow): Promise<Answers[RequestName]> {
	// Whatever the body holds, so that a bridge of another version gets the number.
	if (name === 'hello') return { protocol: PROTOCOL, folders: window.folders(), lastFocus: window.lastFocus() };
	const file = pathIn(name, body);
	switch (name) {
		case 'open':
			if (!(await isFile(file))) throw new RefusedRequest('missing');
			await window.open(file);
			return { is: 'opened' };
		case 'unsaved':
			return { isUnsaved: window.hasUnsaved(file) };
		case 'finished':
			return begin(() => window.playFinished(file));
		case 'signal':
			return begin(() => window.playSignal(file));
	}
}

function send(response: ServerResponse, status: number, answer: object): void {
	response.writeHead(status, { 'Content-Type': 'application/json', Connection: 'close' });
	response.end(JSON.stringify(answer));
}

function serverFor(window: BridgeWindow, token: string, limits: Limits): Server {
	const timers = new WeakMap<Socket, NodeJS.Timeout>();
	function limit(socket: Socket, milliseconds: number): void {
		clearTimeout(timers.get(socket));
		timers.set(socket, setTimeout(() => socket.destroy(), milliseconds));
	}
	const server = createServer(async (request, response) => {
		const { socket } = request;
		// The other side can go away at any moment.
		response.on('error', () => undefined);
		try {
			checkSender(request, addressOf(socket.localPort!), token);
			const name = nameOf(request);
			const body = await bodyOf(request);
			limit(socket, limits.answer);
			send(response, 200, await answerOf(name, body, window));
		} catch (error) {
			const reason = error instanceof RefusedRequest ? error.reason : 'failed';
			send(response, STATUS[reason], { refused: reason });
		}
	});
	server.on('connection', (socket) => {
		limit(socket, limits.request);
		socket.on('close', () => clearTimeout(timers.get(socket)));
	});
	return server;
}

/** Only this computer can reach the port, which the system chooses. */
const listen = (server: Server) =>
	new Promise<number>((resolve, reject) => {
		server.once('error', reject);
		server.listen({ host: HOST, port: 0, exclusive: true }, () => resolve((server.address() as AddressInfo).port));
	});

/** Writes the file of the window so that the bridge never sees a half one, and gives its path. */
async function writeFile(bridgeFolder: string, window: WindowFile): Promise<string> {
	const folder = join(bridgeFolder, WINDOWS_FOLDER);
	await promises.mkdir(folder, { recursive: true, mode: 0o700 });
	// The folder can be there already, with other rights. Windows knows only those of the home folder.
	await promises.chmod(folder, 0o700);
	const name = randomUUID();
	const temporary = join(folder, `new-${name}`);
	const path = join(folder, name + WINDOW_FILE_END);
	try {
		await promises.writeFile(temporary, JSON.stringify(window), { flag: 'wx', mode: 0o600 });
		await withPatience(() => promises.rename(temporary, path));
	} catch (error) {
		await promises.unlink(temporary).catch(() => undefined);
		throw error;
	}
	return path;
}

/** Listens until it is closed. `bridgeFolder` is the folder that both sides know. It never fails. */
export async function startBridgeServer(window: BridgeWindow, bridgeFolder: string, limits = LIMITS): Promise<Listener> {
	const token = randomBytes(32).toString('hex');
	const server = serverFor(window, token, limits);
	function stop(): void {
		server.close();
		server.closeAllConnections();
	}
	try {
		const port = await listen(server);
		// An error that comes later must not end the extension.
		server.on('error', () => undefined);
		const path = await writeFile(bridgeFolder, { port, token, pid: process.pid });
		return {
			isListening: true,
			close() {
				stop();
				try {
					unlinkSync(path);
				} catch {
					// The bridge deletes it when the process is gone.
				}
			},
		};
	} catch (error) {
		stop();
		return { isListening: false, code: (error as NodeJS.ErrnoException).code ?? 'unknown' };
	}
}
