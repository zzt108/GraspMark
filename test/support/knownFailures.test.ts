import { describe, expect, it } from 'vitest';
import { parseCatalog } from '../catalog/featureRuleCatalog';
import { loadFeatures } from '../catalog/repoFiles';
import { judge } from './knownFailures';
import { readKnownFailures } from './records';

/** One test per line of the table "Known failures" in the specification. */
describe('judge', () => {
	it('accepts a result as wanted that is not in the list', () => {
		expect(() => judge('good', 'good', undefined)).not.toThrow();
	});

	it('reports a wrong result that is not in the list as a new failure', () => {
		expect(() => judge('bad', 'good', undefined)).toThrow('New failure');
	});

	it('accepts the same wrong result as recorded', () => {
		expect(() => judge('bad', 'good', 'bad')).not.toThrow();
	});

	it('reports another wrong result than recorded as a changed failure', () => {
		expect(() => judge('worse', 'good', 'bad')).toThrow('Changed failure');
	});

	it('reports a result as wanted that is still in the list as repaired', () => {
		expect(() => judge('good', 'good', 'bad')).toThrow('Repaired');
	});
});

describe('known-failures.json', () => {
	it('has entries for exactly the rules marked with @defect', () => {
		const defectRules = parseCatalog(loadFeatures())
			.rules.filter((rule) => rule.hasDefect)
			.map((rule) => rule.id);
		expect(Object.keys(readKnownFailures()).sort()).toEqual(defectRules.sort());
	});

	it('has at least one example for each entry', () => {
		const empty = Object.entries(readKnownFailures())
			.filter(([, examples]) => Object.keys(examples).length === 0)
			.map(([ruleId]) => ruleId);
		expect(empty).toEqual([]);
	});
});
