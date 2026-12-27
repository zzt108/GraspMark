import { expect, it } from 'vitest';
import { leftOut, type RanFile, scenariosOf } from './leftOut';
import { partOf, PARTS } from './parts';

const NAMES = [...'abcdefgh'];
const FEATURE = [
	'Feature: Letters',
	'  Rule: Letters.Known',
	...NAMES.map((name) => `    Scenario: ${name}\n      Given a step`),
	'    Scenario Outline: many\n      Given <x>\n      Examples:\n        | x |\n        | 1 |\n        | 2 |',
].join('\n');
const run = (partFor: (project: number) => number): RanFile[] =>
	Array.from({ length: PARTS }, (_part, project) => ({
		project: `page-${project + 1}`,
		area: 'Letters',
		scenarios: partOf([{ scenarii: scenariosOf(FEATURE) }], partFor(project)).flatMap(({ scenarii }) => scenarii),
	}));

it('finds nothing when each part runs its own scenarios', () => {
	expect(leftOut(run((project) => project), () => FEATURE)).toEqual([]);
});

it('names the scenarios that no part has run', () => {
	const found = leftOut(run(() => 0), () => FEATURE);
	expect(found).toContain('page Letters: Letters.Known: b (0 of 1)');
	expect(found).toContain(`page Letters: Letters.Known: a (${PARTS} of 1)`);
});

it('says nothing about a run of only some parts', () => {
	expect(leftOut(run((project) => project).slice(1), () => FEATURE)).toEqual([]);
});
