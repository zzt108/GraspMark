import type { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';

type Feature = Awaited<ReturnType<typeof loadFeature>>;
type Rule = Parameters<Parameters<typeof describeFeature>[1]>[0]['Rule'];

/** Registers every scenario of a feature whose steps are all defined with `defineSteps`. */
export function registerAllScenarios(feature: Feature, Rule: Rule): void {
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
