/** The PlantUML diagrams in the Markdown files of this repository: real ones, with the styles and the kinds that people use. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findDiagrams } from '../../src/bridge/diagrams/findDiagrams.ts';
import { ROOT } from './paths.ts';

/** Also new files, but none that Git ignores: those change all the time. */
export const filesOfGit = (pattern: string) =>
	execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', pattern], { cwd: ROOT, encoding: 'utf8' })
		.split('\0')
		.filter((path) => path && existsSync(join(ROOT, path)));
export const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');

export const ownDiagrams = () =>
	filesOfGit('*.md').flatMap((path) => findDiagrams(read(path), ['plantuml', 'puml']).map((diagram) => ({ path, ...diagram })));
