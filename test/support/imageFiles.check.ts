import { expect, test } from 'vitest';
import { readObservations } from './observed.ts';

const REPORTED = { sentAfterThree: 1, sentAfterOther: 0, sentAfterClosing: 0 };

test('image files that are written together are reported once, other files and a closed view never', () => {
	expect(readObservations().imageFilesChanged).toEqual({ ...REPORTED, sentAfterDeeper: 1 });
});

test('outside a workspace only the folder of the document and those directly in it are watched', () => {
	expect(readObservations().imageFilesChangedOutside).toEqual({ ...REPORTED, sentAfterDeeper: 0 });
});
