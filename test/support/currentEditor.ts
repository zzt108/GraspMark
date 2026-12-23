/** Global setup of the fast tests: builds the editor when it is missing or out of date. */
import { buildEditorIfOutdated } from '../../scripts/editorBuild.ts';
import { ROOT } from './paths.ts';

export default async function setup(): Promise<void> {
	await buildEditorIfOutdated({ root: ROOT });
}
