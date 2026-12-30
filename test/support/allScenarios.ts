import type { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { PART_VARIABLE, partOf } from './parts';

type Feature = Awaited<ReturnType<typeof loadFeature>>;
type Rule = Parameters<Parameters<typeof describeFeature>[1]>[0]['Rule'];

/** Registers the scenarios of a feature, or of the part that this worker runs. Their steps are all defined with `defineSteps`. */
export function registerAllScenarios(feature: Feature, Rule: Rule): void {
	const part = process.env[PART_VARIABLE];
	if (part !== undefined) {
		// Also taken out of the feature, because vitest-cucumber reports a scenario that is not registered.
		const [index, count] = part.split('/').map(Number);
		const kept = partOf(feature.rules, index!, count);
		for (const { rule, scenarii } of kept) (rule.scenarii as (typeof scenarii)[number][]).splice(0, Infinity, ...scenarii);
		(feature.rules as Feature['rules'][number][]).splice(0, Infinity, ...kept.map(({ rule }) => rule));
	}
	for (const rule of feature.rules) {
		Rule(rule.name, ({ RuleScenario, RuleScenarioOutline }) => {
			for (const scenario of rule.scenarii) {
				const register = 'examples' in scenario ? RuleScenarioOutline : RuleScenario;
				register(scenario.description, () => {
					// no steps: only the rule and its scenarios matter here
				});
			}
		});
	}
}
