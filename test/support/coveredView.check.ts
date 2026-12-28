import { expect, test } from 'vitest';
import { readObservations } from './observed.ts';

test('the page is told when another tab covers its view, and not when only the active group changes', () => {
	expect(readObservations().coveredView).toEqual([
		{ step: 'opened', told: [] },
		{ step: 'another group is active', told: [] },
		{ step: 'covered', told: [false] },
		{ step: 'page loaded again', told: [false] },
		{ step: 'in front', told: [true] },
	]);
});
