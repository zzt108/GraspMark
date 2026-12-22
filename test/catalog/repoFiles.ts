import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FeatureSource } from './featureRuleCatalog';

/**
 * The only place that touches the repository's file system: finds the repository root and the
 * feature files, and reads and writes `.doc/rules-overview.md`.
 */

/** The repository root: two levels above this file (`test/catalog/`). */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export const FEATURES_FOLDER = join(ROOT, 'test', 'features');

export const OVERVIEW_PATH = join(ROOT, '.doc', 'rules-overview.md');

/** All feature files under `test/features`, identified by their path relative to it (forward slashes), ordered by path. */
export function loadFeatures(): FeatureSource[] {
  return (readdirSync(FEATURES_FOLDER, { recursive: true }) as string[])
    .filter((name) => name.endsWith('.feature'))
    .map((name) => ({
      relativePath: relative(FEATURES_FOLDER, join(FEATURES_FOLDER, name)).replaceAll('\\', '/'),
      text: readFileSync(join(FEATURES_FOLDER, name), 'utf8'),
    }))
    .sort((a, b) => (a.relativePath < b.relativePath ? -1 : a.relativePath > b.relativePath ? 1 : 0));
}

/** The committed overview with "\n" line endings, or null when the file is missing. */
export function readOverview(): string | null {
  return existsSync(OVERVIEW_PATH) ? readFileSync(OVERVIEW_PATH, 'utf8').replaceAll('\r\n', '\n') : null;
}

export function writeOverview(text: string): void {
  writeFileSync(OVERVIEW_PATH, text, 'utf8');
}
