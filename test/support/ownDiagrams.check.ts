import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { closeBrowser, openEditorPage } from '../browser/editorPage.ts';
import { builtPageHtml } from './builtPage.ts';
import { ROOT } from './paths.ts';

/** Also new files, but none that Git ignores: those change all the time. */
const filesOfGit = (pattern: string) =>
	execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', pattern], { cwd: ROOT, encoding: 'utf8' })
		.split('\0')
		.filter((path) => path && existsSync(join(ROOT, path)));
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');

/** The PlantUML blocks and the numbers of their first lines. One inside a longer block is only an example. */
function diagramsOf(text: string): { line: number; block: string }[] {
	const found = [];
	const lines = text.split('\n');
	for (let index = 0; index < lines.length; index++) {
		const [, fence, language] = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/.exec(lines[index]!) ?? [];
		if (!fence) continue;
		const start = index;
		const end = new RegExp(`^ {0,3}${fence[0]}{${fence.length},}\\s*$`);
		do index++;
		while (index < lines.length && !end.test(lines[index]!));
		if (/^(plantuml|puml)$/i.test(language!)) found.push({ line: start + 1, block: lines.slice(start, index + 1).join('\n') });
	}
	return found;
}

afterAll(closeBrowser);

// The diagrams of the examples are small. These are real ones, with the styles and the kinds that people use.
test('every PlantUML diagram in the Markdown files of this repository is drawn, without a warning about old syntax', { timeout: 60_000 }, async () => {
	const included = Object.fromEntries(filesOfGit('*.puml').map((path) => [path, read(path)]));
	const diagrams = filesOfGit('*.md').flatMap((path) => diagramsOf(read(path)).map((diagram) => ({ path, ...diagram })));
	expect(diagrams.length, 'diagrams found').toBeGreaterThan(20);

	const page = await openEditorPage(builtPageHtml());
	const notDrawn: Record<string, string> = {};
	for (const { path, line, block } of diagrams) {
		page.placeFiles(included, { documentFolder: posix.dirname(path) });
		// Else the drawing before this one would count.
		await page.receive('');
		await page.receive(`${block}\n`);
		const answer = async () => {
			const [drawing] = await page.diagrams();
			if (!drawing) return (await page.diagramNotes())[0]?.message;
			// PlantUML draws this warning above the diagram.
			return /syntax\s+is\s+deprecated/i.test(drawing.text) ? drawing.text : 'drawn';
		};
		await expect.poll(answer, { timeout: 12_000, interval: 20, message: `${path}:${line}` }).toBeDefined();
		const text = (await answer())!;
		if (text !== 'drawn') notDrawn[`${path}:${line}`] = text;
	}
	expect(notDrawn).toEqual({});
});
