/**
 * The question file on the disk. The program of the user writes it too, at any moment, so the bridge writes only
 * over the text that it has just read. It changes the first line, and only `finish` replaces the whole text.
 */
import { closeSync, ftruncateSync, openSync, promises, readFileSync, writeSync } from 'fs';
import { withStateLine } from '../questionRound';
import { ifThere } from './outside';

/** A program can empty a file for a moment while it saves. */
const EMPTY_MS = 1000;

/**
 * What a question file holds; nothing when there is none. An empty one is read again after a moment, and a missing one
 * too if a dialogue runs in it: some programs save by deleting the file and renaming another one.
 */
export async function readQuestions(
	file: string,
	wait: (milliseconds: number) => Promise<void>,
	isExpected = true,
): Promise<Buffer | undefined> {
	const read = () => ifThere(promises.readFile(file));
	const bytes = await read();
	if (bytes ? bytes.length > 0 : !isExpected) return bytes;
	await wait(EMPTY_MS);
	return read();
}

/** The text with another state line. Only the first line is ever decoded, so every other byte stays as it is. */
function withState(bytes: Buffer, state: string): Buffer {
	const end = bytes.findIndex((byte) => byte === 0x0a || byte === 0x0d);
	const behind = end < 0 ? bytes.length : bytes.subarray(end, end + 2).equals(Buffer.from('\r\n')) ? end + 2 : end + 1;
	return Buffer.concat([Buffer.from(withStateLine(bytes.toString('utf8', 0, behind), state)), bytes.subarray(behind)]);
}

/** `length` is that of the old text. */
function writeWhole(open: number, bytes: Buffer, length: number): void {
	// Empty lines cover the rest of a longer old text, because its end can hold the old done box.
	const covering = Buffer.concat([bytes, Buffer.alloc(Math.max(0, length - bytes.length), '\n')]);
	for (let done = 0; done < covering.length; ) done += writeSync(open, covering, done, covering.length - done, done);
	// Only now, so that the file is empty at no moment.
	ftruncateSync(open, bytes.length);
}

/**
 * Writes another text into the file itself. It gives `false`, and writes nothing, when the file does not hold `seen` any
 * more. Nothing else of the bridge runs between this look and the writing.
 */
export function replaceText(file: string, seen: Buffer, bytes: Buffer): boolean {
	let open: number;
	try {
		open = openSync(file, 'r+');
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
		throw error;
	}
	try {
		if (!readFileSync(open).equals(seen)) return false;
		writeWhole(open, bytes, seen.length);
		return true;
	} finally {
		closeSync(open);
	}
}

/** Writes the state line, and gives what the file holds then; nothing when `replaceText` gives `false`. */
export function writeStateLine(file: string, seen: Buffer, state: string): Buffer | undefined {
	const bytes = withState(seen, state);
	return replaceText(file, seen, bytes) ? bytes : undefined;
}
