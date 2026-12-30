/**
 * Finds scenarios that no part has run. The parts take the scenarios of the other parts out of the feature,
 * so without this nobody would notice if one of them ran in no part at all.
 */
import { AstBuilder, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';
import { partCount } from './parts.ts';

/** The scenarios that one project has registered, an outline once for each example. */
export interface RanFile {
	/** Such as "page-1" or "page-rest". */
	project: string;
	/** The name of the steps file, without folder and ending. */
	area: string;
	/** Each as `scenarioKey` makes it. */
	scenarios: string[];
}

export const scenarioKey = (rule: string, scenario: string) => `${rule}: ${scenario}`;

const count = (names: string[]) => {
	const counts = new Map<string, number>();
	for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
	return counts;
};

/** The scenarios of a feature file, an outline once for each example. */
export function scenariosOf(featureText: string): string[] {
	const parser = new Parser(new AstBuilder(IdGenerator.incrementing()), new GherkinClassicTokenMatcher());
	const { feature } = parser.parse(featureText);
	return (feature?.children ?? []).flatMap(({ rule }) =>
		(rule?.children ?? []).flatMap(({ scenario }) => {
			if (!scenario) return [];
			const rows = scenario.examples.reduce((sum, { tableBody }) => sum + tableBody.length, 0);
			return Array.from({ length: scenario.examples.length ? rows : 1 }, () => scenarioKey(rule!.name, scenario.name));
		}),
	);
}

/** Scenarios that ran too seldom or too often. A run of only some of the parts says nothing. */
export function leftOut(ran: RanFile[], featureOf: (area: string) => string): string[] {
	const groups = new Map<string, RanFile[]>();
	for (const file of ran) {
		const group = `${file.project.replace(/-\d+$/, '')} ${file.area}`;
		groups.set(group, [...(groups.get(group) ?? []), file]);
	}
	return [...groups].flatMap(([group, files]) => {
		const isInParts = /-\d+$/.test(files[0]!.project);
		if (isInParts && files.length !== partCount(files[0]!.project)) return [];
		const seen = count(files.flatMap(({ scenarios }) => scenarios));
		const wanted = count(scenariosOf(featureOf(files[0]!.area)));
		return [...new Set([...wanted.keys(), ...seen.keys()])]
			.filter((name) => (seen.get(name) ?? 0) !== (wanted.get(name) ?? 0))
			.map((name) => `${group}: ${name} (${seen.get(name) ?? 0} of ${wanted.get(name) ?? 0})`);
	});
}
