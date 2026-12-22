import { readFileSync } from 'node:fs';
import type { Observations } from '../probe/observations';
import { OBSERVATIONS_PATH } from './paths.ts';

/** What the probe saw in this run. A failure of the probe itself turns every step that asks red. */
export function readObservations(): Observations {
	const observations = JSON.parse(readFileSync(OBSERVATIONS_PATH, 'utf8')) as Observations;
	if (observations.harnessError !== undefined) {
		throw new Error(`The probe failed: ${observations.harnessError}`);
	}
	return observations;
}
