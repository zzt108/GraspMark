import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const OUT = join(ROOT, 'test', 'out');
export const WINDOW_OBSERVATIONS_PATH = join(OUT, 'window-observations.json');
export const PACKAGE_PATH = join(OUT, 'graspmark.vsix');
export const PACKAGE_FILES_PATH = join(OUT, 'package-files.json');
export const PACKAGE_VERSIONS_PATH = join(OUT, 'package-versions.json');
/** The licence file of the editor, as the package has it. */
export const PACKAGE_LICENCES_PATH = join(OUT, 'package-licences.txt');
/** The licence file of the bridge, as the package has it. */
export const PACKAGE_BRIDGE_LICENCES_PATH = join(OUT, 'package-bridge-licences.txt');
export const MARKERS_FOLDER = join(ROOT, '.version');
export const ROOT_PACKAGE_JSON = join(ROOT, 'package.json');
export const OBSERVATIONS_PATH = join(OUT, 'observations.json');
export const SAMPLES_FOLDER = join(ROOT, 'test', 'samples', 'roundtrip');
export const KNOWN_FAILURES_PATH = join(ROOT, 'test', 'records', 'known-failures.json');
