import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const OUT = join(ROOT, 'test', 'out');
export const WINDOW_OBSERVATIONS_PATH = join(OUT, 'window-observations.json');
export const PACKAGE_PATH = join(OUT, 'graspmark.vsix');
export const PACKAGE_FILES_PATH = join(OUT, 'package-files.json');
export const PACKAGE_VERSIONS_PATH = join(OUT, 'package-versions.json');
export const MARKERS_FOLDER = join(ROOT, '.version');
export const ROOT_PACKAGE_JSON = join(ROOT, 'package.json');
export const OBSERVATIONS_PATH = join(OUT, 'observations.json');
export const SAMPLES_FOLDER = join(ROOT, 'test', 'samples', 'roundtrip');
export const KNOWN_FAILURES_PATH = join(ROOT, 'test', 'records', 'known-failures.json');
export const EDITOR_TEXT_PATH = join(ROOT, 'test', 'records', 'editor-text.json');
/** The editor's texts of this run; a recording run without errors makes them the record. */
export const CURRENT_EDITOR_TEXT_PATH = join(OUT, 'current-editor-text.json');
