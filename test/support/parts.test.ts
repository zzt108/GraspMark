import { expect, it } from 'vitest';
import { partOf, PARTS } from './parts';

it('runs each scenario in exactly one part', () => {
	const names = [...'abcdefghijklmno'];
	const rules = [{ scenarii: names.slice(0, 9) }, { scenarii: [] }, { scenarii: names.slice(9) }];
	const parts = Array.from({ length: PARTS }, (_part, part) => partOf(rules, part).flatMap(({ scenarii }) => scenarii));
	expect(parts.flat().sort()).toEqual(names);
	expect(Math.min(...parts.map((part) => part.length))).toBeGreaterThan(0);
});
