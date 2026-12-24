import { afterAll, expect, test } from 'vitest';
import { closeBrowser, openEditorPage } from '../browser/editorPage.ts';
import { builtPageHtml } from './builtPage.ts';

/** The editor removes such parts from a document itself; the page's policy is the second line of defence. */
const pageWith = (part: string) => builtPageHtml().replace('</body>', `${part}</body>`);

const ONE_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

afterAll(closeBrowser);

// `openEditorPage` fails when the policy blocks a script or a style.
test('a script without the nonce does not run', async () => {
	await expect(openEditorPage(pageWith('<script>window.x = 1;</script>'))).rejects.toThrow(
		'script-src-elem inline',
	);
});

test('a style sheet from another address is not loaded', async () => {
	const address = 'https://example.com/a.css';
	await expect(openEditorPage(pageWith(`<link rel="stylesheet" href="${address}">`))).rejects.toThrow(
		`style-src-elem ${address}`,
	);
});

test('an image inside the document text shows as source and is not loaded', async () => {
	const page = await openEditorPage(builtPageHtml());
	await page.receive(`![dot](${ONE_PIXEL})\n`);
	expect(await page.shownText()).toContain(`![dot](${ONE_PIXEL})`);
	expect(await page.shownImages()).toBe(0);
	expect(page.outsideRequests()).toEqual([]);
});
