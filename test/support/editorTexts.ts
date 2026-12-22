import { closeBrowser, openEditorPage } from '../browser/editorPage.ts';
import type { EditorTexts } from './records.ts';
import { pageTextOf, sampleNames } from './samples.ts';

/** The browser half of the round trip: every sample goes into a new editor and comes out again. */
export async function collectEditorTexts(): Promise<EditorTexts> {
	const texts: EditorTexts = {};
	try {
		for (const name of sampleNames()) {
			const page = await openEditorPage();
			await page.receive(pageTextOf(name));
			texts[name] = await page.editorText();
			await page.close();
		}
	} finally {
		await closeBrowser();
	}
	return texts;
}
