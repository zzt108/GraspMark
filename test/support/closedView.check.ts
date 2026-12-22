import { expect, test } from 'vitest';
import { readObservations } from './observed.ts';

test('after a view is closed, a save sends nothing to it', () => {
	expect(readObservations().loggedActions!.textsSentAfterClosing).toBe(0);
});
