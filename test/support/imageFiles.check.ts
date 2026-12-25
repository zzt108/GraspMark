import { expect, test } from 'vitest';
import { readObservations } from './observed.ts';

const REPORTED = { sentAfterThree: 1, sentAfterOther: 0, sentAfterClosing: 0 };

test('image files that are written together are reported once, other files and a closed view never', () => {
	expect(readObservations().imageFilesChanged).toEqual({ ...REPORTED, sentAfterDeeper: 1 });
});

test('outside a workspace only the folder of the document and those directly in it are watched', () => {
	expect(readObservations().imageFilesChangedOutside).toEqual({ ...REPORTED, sentAfterDeeper: 0 });
});

test('every kind of image file beside a document outside a workspace is reported, and so is a deleted one', () => {
	expect(readObservations().imageFilesOutside).toEqual({ unreported: [], deletionReported: true });
});

test('the page may read its own files and the workspace, or only the folder of a document outside of one', () => {
	expect(readObservations().readableFolders).toEqual({
		inWorkspace: ['src', 'dist', 'workspace'],
		outside: ['src', 'dist', 'folder of the outside document'],
		untitled: ['src', 'dist'],
	});
});
