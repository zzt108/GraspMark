import { posix } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { warningsIn } from '../../src/diagramResult.ts';
import { closeBrowser, openEditorPage } from '../browser/editorPage.ts';
import { builtPageHtml } from './builtPage.ts';
import { filesOfGit, ownDiagrams, read } from './ownDiagrams.ts';

afterAll(closeBrowser);

// The diagrams of the examples are small.
test('every PlantUML diagram in the Markdown files of this repository is drawn, without a warning', { timeout: 60_000 }, async () => {
	const included = Object.fromEntries(filesOfGit('*.puml').map((path) => [path, read(path)]));
	const diagrams = ownDiagrams();
	expect(diagrams.length, 'diagrams found').toBeGreaterThan(20);

	const page = await openEditorPage(builtPageHtml());
	const notDrawn: Record<string, string> = {};
	for (const { path, line, source } of diagrams) {
		page.placeFiles(included, { documentFolder: posix.dirname(path) });
		// Else the drawing before this one would count.
		await page.receive('');
		await page.receive(`\`\`\`\`plantuml\n${source}\n\`\`\`\`\n`);
		const answer = async () => {
			const [drawing] = await page.diagrams();
			if (!drawing) return (await page.diagramNotes())[0]?.message;
			// PlantUML draws them above the diagram.
			return warningsIn(drawing.svg).join(' ') || 'drawn';
		};
		await expect.poll(answer, { timeout: 12_000, interval: 20, message: `${path}:${line}` }).toBeDefined();
		const text = (await answer())!;
		if (text !== 'drawn') notDrawn[`${path}:${line}`] = text;
	}
	expect(notDrawn).toEqual({});
});
