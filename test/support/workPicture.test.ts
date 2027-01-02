/** What the picture of the page "Work" shows when `Work.feature` does not say it. */
import { expect, test } from 'vitest';
import { workPicture } from '../../src/workPicture.ts';

test('a long name of a project is cut, but not the number of the question file', () => {
	const picture = workPicture([{ key: 'a', project: 'x'.repeat(41), name: 'Export', number: '2', section: 'you', isOpened: true, activity: 0 }]);
	expect(picture).toContain(`**${'x'.repeat(40)}<U+2026>-2: Export**`);
});
