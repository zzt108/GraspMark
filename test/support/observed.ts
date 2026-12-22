import { readFileSync } from 'node:fs';
import type { Observations } from '../probe/observations';
import type { WindowObservations } from '../window/observations';
import { OBSERVATIONS_PATH, WINDOW_OBSERVATIONS_PATH } from './paths.ts';

/** What the probe saw in this run. A failure of the probe itself turns every step that asks red. */
export function readObservations(): Observations {
	const observations = JSON.parse(readFileSync(OBSERVATIONS_PATH, 'utf8')) as Observations;
	if (observations.harnessError !== undefined) {
		throw new Error(`The probe failed: ${observations.harnessError}`);
	}
	return observations;
}

/** What Playwright saw in the window with the installed package, in this run. */
export function readWindowObservations(): WindowObservations {
	const seen = JSON.parse(readFileSync(WINDOW_OBSERVATIONS_PATH, 'utf8')) as WindowObservations;
	if (seen.harnessError !== undefined) {
		throw new Error(`The window run failed: ${seen.harnessError}`);
	}
	return seen;
}
