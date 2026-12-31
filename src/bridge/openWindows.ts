/**
 * Finds the windows of VS Code that listen now, and sends them requests. A program of the same user can write into the
 * folder of the windows too, so nothing that is read or answered here counts before its form is checked. A failure gives
 * nothing: its text could hold a path or the key.
 */
import { promises } from 'fs';
import { request } from 'http';
import { join, sep } from 'path';
import {
	addressOf,
	type Answers,
	type FileRequest,
	type Hello,
	HOST,
	keyHeader,
	type RequestName,
	WINDOW_FILE_END,
	type WindowFile,
	WINDOWS_FOLDER,
} from '../bridgeMessages';
import { keyOf } from '../questionPlaces';
import { bridgeFolder, type Outside } from './outside';

export interface OpenWindow extends Hello {
	/** How to reach it. */
	file: WindowFile;
}

/** Sends one request on a connection of its own. It fails when no whole answer has come after `limit` milliseconds. */
function post({ port, token }: WindowFile, name: RequestName, body: string, limit: number): Promise<unknown> {
	const headers = {
		// Node would leave out the number of the port 80.
		Host: addressOf(port),
		Authorization: keyHeader(token),
		'Content-Type': 'application/json',
		'Content-Length': Buffer.byteLength(body),
	};
	const options = { host: HOST, port, path: `/${name}`, method: 'POST', agent: false, headers, signal: AbortSignal.timeout(limit) };
	return new Promise((resolve, reject) => {
		const sent = request(options, async (response) => {
			try {
				let text = '';
				for await (const part of response.setEncoding('utf8')) text += part;
				resolve(JSON.parse(text));
			} catch (error) {
				reject(error);
			}
		});
		sent.on('error', reject);
		sent.end(body);
	});
}

/** What a window answers; nothing when it does not. The caller checks the form, which a refusal does not have either. */
export async function ask<Name extends RequestName>(
	window: WindowFile,
	name: Name,
	body: FileRequest | undefined,
	limit: number,
): Promise<Partial<Answers[Name]> | undefined> {
	try {
		return ((await post(window, name, JSON.stringify(body ?? {}), limit)) ?? undefined) as Partial<Answers[Name]> | undefined;
	} catch {
		return undefined;
	}
}

/** What the small file of a window says; nothing when it is damaged. */
function windowFileIn(text: string): WindowFile | undefined {
	try {
		const { port, token, pid } = JSON.parse(text) as Record<keyof WindowFile, unknown>;
		const isPort = Number.isInteger(port) && (port as number) > 0 && (port as number) < 65536;
		// 0 and the numbers below it would stand for groups of processes.
		const isProcess = Number.isInteger(pid) && (pid as number) > 0;
		return isPort && isProcess && typeof token === 'string' ? { port: port as number, token, pid: pid as number } : undefined;
	} catch {
		return undefined;
	}
}

function isHello(answer: Partial<Hello> | undefined): answer is Hello {
	const { protocol, folders, lastFocus } = answer ?? {};
	const areFolders = Array.isArray(folders) && folders.every((folder) => typeof folder === 'string');
	return typeof protocol === 'number' && typeof lastFocus === 'number' && areFolders;
}

/** Only this answer of the system means it. For a living window of an administrator it says "access denied". */
function isGone(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return false;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === 'ESRCH';
	}
}

/** The window of one small file; nothing when it does not answer. The file goes away only with the process. */
async function windowOf(path: string, limit: number): Promise<OpenWindow | undefined> {
	const file = windowFileIn(await promises.readFile(path, 'utf8').catch(() => ''));
	if (!file) return undefined;
	const hello = await ask(file, 'hello', undefined, limit);
	if (isHello(hello)) return { ...hello, file };
	if (isGone(file.pid)) await promises.unlink(path).catch(() => undefined);
	return undefined;
}

/** All windows that answer within `limit` milliseconds. They are asked at the same time. */
export async function openWindows(outside: Outside, limit: number): Promise<OpenWindow[]> {
	const folder = join(bridgeFolder(outside), WINDOWS_FOLDER);
	const names = await promises.readdir(folder).catch(() => []);
	const files = names.filter((name) => name.endsWith(WINDOW_FILE_END));
	const windows = await Promise.all(files.map((name) => windowOf(join(folder, name), limit)));
	return windows.filter((window) => window !== undefined);
}

/** How long the path of the folder is if it holds the file, else 0. */
function depthOf(folder: string, file: string): number {
	const key = keyOf(folder);
	// With the sign behind it, because `C:\Git\Shop` does not hold a file of `C:\Git\Shop2`. The path of a drive has it.
	const beginning = key.endsWith(sep) ? key : key + sep;
	return keyOf(file).startsWith(beginning) ? beginning.length : 0;
}

/** The window with the longest folder that holds the file. Among equals, and for a file outside, the last focus decides. */
export function windowFor(file: string, windows: OpenWindow[]): OpenWindow | undefined {
	const depth = ({ folders }: OpenWindow) => Math.max(0, ...folders.map((folder) => depthOf(folder, file)));
	return [...windows].sort((a, b) => depth(b) - depth(a) || b.lastFocus - a.lastFocus)[0];
}
