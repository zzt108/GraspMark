import { expect, it } from 'vitest';
import { DIAGRAM_PARTS, partOf, PARTS, SKILL_PARTS } from './parts';

it.each([PARTS, SKILL_PARTS, DIAGRAM_PARTS])('runs each scenario in exactly one of %i parts', (count) => {
	const names = [...'abcdefghijklmno'];
	const rules = [{ scenarii: names.slice(0, 9) }, { scenarii: [] }, { scenarii: names.slice(9) }];
	const parts = Array.from({ length: count }, (_part, part) => partOf(rules, part, count).flatMap(({ scenarii }) => scenarii));
	expect(parts.flat().sort()).toEqual(names);
	expect(Math.min(...parts.map((part) => part.length))).toBeGreaterThan(0);
});
