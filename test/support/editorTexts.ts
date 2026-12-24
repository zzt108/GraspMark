import { closeBrowser, openEditorPage } from '../browser/editorPage.ts';
import { pageTextOf, sampleNames } from './samples.ts';

/**
 * The browser half of the round trip: every sample goes into a new editor, one letter is typed at its
 * end, and what the page posts is kept, by sample.
 */
export async function collectEditorTexts(pageHtml: string): Promise<Record<string, string>> {
	const texts: Record<string, string> = {};
	try {
		for (const name of sampleNames()) {
			const page = await openEditorPage(pageHtml);
			await page.receive(pageTextOf(name));
			await page.press('Control+End');
			await page.type('x');
			const posted = (await page.postedMessages()).at(-1)?.text;
			if (posted === undefined || posted !== (await page.editorText())) {
				throw new Error(`${name}: the page did not post what the editor holds.`);
			}
			texts[name] = posted;
			await page.close();
		}
	} finally {
		await closeBrowser();
	}
	return texts;
}
