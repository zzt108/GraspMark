/**
 * Builds the editor into `dist/`: `node scripts/buildEditor.ts`. With `--if-outdated` it builds only
 * when the editor is missing or out of date.
 */
import { fileURLToPath } from 'node:url';
import { buildEditor, buildEditorIfOutdated } from './editorBuild.ts';

const options = { root: fileURLToPath(new URL('../', import.meta.url)) };

try {
	if (!process.argv.includes('--if-outdated')) await buildEditor(options);
	else if (!(await buildEditorIfOutdated(options))) console.log('The editor is up to date.');
} catch (error) {
	console.error(`The editor was not built. ${(error as Error).message}`);
	process.exitCode = 1;
}
