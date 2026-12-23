/** The page of the formatted view, built from the source without VS Code. */
import { pageHtml } from '../../src/pageHtml.ts';
import { CSP_SOURCE, PAGE_ORIGIN } from '../probe/observations.ts';
import { ROOT } from './paths.ts';

const addressOf = (file: string) => encodeURI(`${PAGE_ORIGIN}/${ROOT.replaceAll('\\', '/')}${file}`);

/** `builtPage.check.ts` compares it with the page that the host builds inside VS Code. */
export const builtPageHtml = (): string =>
	pageHtml({
		cspSource: CSP_SOURCE,
		ckeditorUri: addressOf('ckeditor5-build-markdown/build/ckeditor.js'),
		initScriptUri: addressOf('src/markdownEditorInitScript.js'),
		nonce: 'test',
	});
