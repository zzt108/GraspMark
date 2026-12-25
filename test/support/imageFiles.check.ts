import { expect, test } from 'vitest';
import { readObservations } from './observed.ts';

test('image files that are written together are reported once, other files and a closed view never', () => {
	expect(readObservations().imageFilesChanged).toEqual({
		sentAfterThree: 1,
		sentAfterOther: 0,
		sentAfterClosing: 0,
	});
});
