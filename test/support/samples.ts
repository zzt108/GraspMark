import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SAMPLES_FOLDER } from './paths.ts';

export type LineEndings = 'LF' | 'CRLF';

/** The exact bytes of a sample; for CRLF a converted copy in memory, the sample itself stays as it is. */
export function sampleBytes(name: string, lineEndings: LineEndings): Buffer {
	const bytes = readFileSync(join(SAMPLES_FOLDER, `${name}.md`));
	if (bytes.includes('\r')) {
		throw new Error(`Sample ${name} is expected to have LF line endings.`);
	}
	return lineEndings === 'LF' ? bytes : Buffer.from(bytes.toString('utf8').replaceAll('\n', '\r\n'));
}

/** The document that a feature file writes as `first, second`: one paragraph for each part. */
export const paragraphs = (text: string) => text.split(', ').join('\n\n');

export function sampleNames(): string[] {
	return readdirSync(SAMPLES_FOLDER)
		.filter((file) => file.endsWith('.md'))
		.map((file) => file.slice(0, -'.md'.length))
		.sort();
}

/** The bytes as text, byte order mark included. Throws when the text would not hold every byte. */
export function exactText(bytes: Buffer): string {
	const text = bytes.toString('utf8');
	if (!Buffer.from(text, 'utf8').equals(bytes)) {
		throw new Error('The bytes are not valid UTF-8.');
	}
	return text;
}

const BYTE_ORDER_MARK = '\uFEFF';

/** The sample as the host sends it to the page: without byte order mark, line ends as `\n`. */
export function pageTextOf(name: string): string {
	const text = exactText(sampleBytes(name, 'LF'));
	return text.startsWith(BYTE_ORDER_MARK) ? text.slice(BYTE_ORDER_MARK.length) : text;
}

/** In no sample; still in the file when nothing was written back. */
export const PLACEHOLDER = 'placeholder that nobody has overwritten';

/**
 * What the file holds before the write-back: the placeholder with the sample's byte order mark. It
 * always has a line break, `\n` like every sample; without one VS Code would choose CRLF on Windows.
 */
export function contentBeforeWriteBack(name: string): string {
	const hasMark = exactText(sampleBytes(name, 'LF')).startsWith(BYTE_ORDER_MARK);
	return `${hasMark ? BYTE_ORDER_MARK : ''}${PLACEHOLDER}\n`;
}

/** Files that the probe opens in the real window, by their name in the work folder. */
export const openedFiles: Record<string, { sample: string; lineEndings: LineEndings }> = {
	'plain-LF.md': { sample: 'plain', lineEndings: 'LF' },
	'plain-CRLF.md': { sample: 'plain', lineEndings: 'CRLF' },
	'html-comment-LF.md': { sample: 'html-comment', lineEndings: 'LF' },
};
