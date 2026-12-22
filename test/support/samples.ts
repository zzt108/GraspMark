import { readFileSync } from 'node:fs';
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

/** Files that the probe opens in the real window, by their name in the work folder. */
export const openedFiles: Record<string, { sample: string; lineEndings: LineEndings }> = {
	'plain-LF.md': { sample: 'plain', lineEndings: 'LF' },
	'plain-CRLF.md': { sample: 'plain', lineEndings: 'CRLF' },
	'html-comment-LF.md': { sample: 'html-comment', lineEndings: 'LF' },
};
