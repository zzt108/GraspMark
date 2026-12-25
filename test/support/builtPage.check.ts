import { expect, test } from 'vitest';
import { builtPageHtml } from './builtPage.ts';
import { readObservations } from './observed.ts';

/** Without the nonce and the folders of the document, and with every address written the same way. */
const comparable = (html: string) =>
	html
		.replaceAll(/ data-(document|workspace)-folder="[^"]*"/g, '')
		.replaceAll(/nonce(-|=")[^'"]+/g, 'nonce')
		.replaceAll(
			/(src|href)="([^"]*)"/g,
			(_all, name: string, address: string) => `${name}="${decodeURIComponent(address).toLowerCase()}"`,
		);

test('the fast tests use the same page as the host builds in VS Code', () => {
	expect(comparable(builtPageHtml())).toBe(comparable(readObservations().pageHtml));
});
