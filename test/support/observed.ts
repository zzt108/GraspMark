import { readFileSync } from 'node:fs';
import type { Observations } from '../probe/observations';
import type { WindowObservations } from '../window/observations';
import { OBSERVATIONS_PATH, WINDOW_OBSERVATIONS_PATH } from './paths.ts';

/**
 * The files hold the last slow run. In the fast tests that is an old one, whatever the code does now,
 * so an example that reads them there has lost its tag.
 */
function readResult(path: string): unknown {
	if (process.env.VITEST_EXCLUDE_TAGS?.split(',').includes('slow')) {
		throw new Error('This example needs the results of a VS Code run: tag it with @slow.');
	}
	return JSON.parse(readFileSync(path, 'utf8'));
}

/** What the probe saw in this run. A failure of the probe itself turns every step that asks red. */
export function readObservations(): Observations {
	const observations = readResult(OBSERVATIONS_PATH) as Observations;
	if (observations.harnessError !== undefined) {
		throw new Error(`The probe failed: ${observations.harnessError}`);
	}
	return observations;
}

/** What Playwright saw in the window with the installed package, in this run. */
export function readWindowObservations(): WindowObservations {
	const seen = readResult(WINDOW_OBSERVATIONS_PATH) as WindowObservations;
	if (seen.harnessError !== undefined) {
		throw new Error(`The window run failed: ${seen.harnessError}`);
	}
	return seen;
}
