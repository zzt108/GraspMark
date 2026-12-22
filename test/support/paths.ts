import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const OUT = join(ROOT, 'test', 'out');
export const OBSERVATIONS_PATH = join(OUT, 'observations.json');
export const SAMPLES_FOLDER = join(ROOT, 'test', 'samples', 'roundtrip');
export const KNOWN_FAILURES_PATH = join(ROOT, 'test', 'records', 'known-failures.json');
export const EDITOR_TEXT_PATH = join(ROOT, 'test', 'records', 'editor-text.json');
/** The editor's texts of a recording run, until the run has ended without errors. */
export const NEW_EDITOR_TEXT_PATH = join(OUT, 'new-editor-text.json');
