import { readFileSync } from 'node:fs';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect, type TestContext } from 'vitest';
import { AstBuilder, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';
import { allProblems } from '../../catalog/catalogChecks';
import { parseCatalog, type FeatureCatalog, type FeatureSource } from '../../catalog/featureRuleCatalog';
import { loadFeatures, OVERVIEW_PATH, readOverview, writeOverview } from '../../catalog/repoFiles';
import { renderOverview, UPDATE_ENVIRONMENT_VARIABLE } from '../../catalog/rulesOverviewRenderer';

const feature = await loadFeature('features/Meta.feature');

/**
 * vitest-cucumber drops doc-string lines that start with "#" (it reads them as comments), so the
 * expected overview text comes from the official Gherkin parse of this file, by scenario name.
 */
const overviewDocStrings = new Map(
  parseScenarioDocStrings(readFileSync('features/Meta.feature', 'utf8')).map(([name, docs]) => [name, docs.at(-1)]),
);

function parseScenarioDocStrings(text: string): [string, string[]][] {
  const parser = new Parser(new AstBuilder(IdGenerator.incrementing()), new GherkinClassicTokenMatcher());
  const rules = parser.parse(text).feature?.children.flatMap((c) => (c.rule ? [c.rule] : [])) ?? [];
  return rules.flatMap((rule) =>
    rule.children.flatMap((c) =>
      c.scenario ? [[c.scenario.name, c.scenario.steps.flatMap((s) => (s.docString ? [s.docString.content] : []))]] : [],
    ),
  ) as [string, string[]][];
}

function scenarioName(ctx: TestContext): string {
  return (ctx.task.suite?.name ?? '').replace(/^Scenario: /, '');
}

type State = { sources: FeatureSource[]; catalog?: FeatureCatalog; overview?: string; problems: string[] };
let state: State = { sources: [], problems: [] };

const givenFile = (_ctx: unknown, path: string, text: string) => {
  state.sources.push({ relativePath: path, text });
};
const noProblems = () => {
  // Asserted on the joined string: the problems must be readable in full.
  expect(state.problems.join('\n'), 'there should be no problems').toBe('');
};

describeFeature(feature, ({ Rule, BeforeEachScenario, defineSteps }) => {
  BeforeEachScenario(() => {
    state = { sources: [], problems: [] };
  });

  defineSteps(({ Given, And, When, Then }) => {
    Given('a feature file {string} containing:', givenFile);
    And('a feature file {string} containing:', givenFile);
    Given('the repository feature files', () => {
      state.sources.push(...loadFeatures());
    });
    When('the feature catalog is checked', () => {
      state.catalog = parseCatalog(state.sources);
      state.problems = allProblems(state.catalog);
    });
    When('the overview is rendered', () => {
      state.overview = renderOverview(parseCatalog(state.sources));
    });
    Then('rule {string} has status {any}', (_ctx: unknown, id: string, expected: string) => {
      const rules = state.catalog?.rules.filter((r) => r.id === id) ?? [];
      expect(rules).toHaveLength(1);
      const rule = rules[0]!;
      expect(rule.coverage + (rule.hasDefect ? '+defect' : '')).toBe(expected);
    });
    Then('there are no problems', noProblems);
    And('there are no problems', noProblems);
    Then('the problems are:', (_ctx: unknown, table: { problem: string }[]) => {
      const sorted = (list: string[]) => [...list].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      expect(sorted(state.problems)).toEqual(sorted(table.map((row) => row.problem.trim())));
    });
    // A doc string cannot express the final newline, so the step adds exactly one to the expected text.
    Then('the overview is:', (ctx: TestContext) => {
      const docString = overviewDocStrings.get(scenarioName(ctx));
      expect(docString, `doc string of "${scenarioName(ctx)}"`).toBeDefined();
      expect(state.overview).toBe(docString!.replaceAll('\r\n', '\n') + '\n');
    });
    Then('the committed overview is current', () => {
      const rendered = state.overview!.replaceAll('\r\n', '\n');
      if (process.env[UPDATE_ENVIRONMENT_VARIABLE] === '1') {
        writeOverview(rendered);
        return;
      }
      const committed = readOverview();
      const because = `${OVERVIEW_PATH} is ${committed === null ? 'missing' : 'out of date'}. Regenerate it with: npm run rules:overview`;
      expect(committed, because).toBe(rendered);
    });
  });

  // Every scenario uses only the shared steps above.
  for (const rule of feature.rules) {
    Rule(rule.name, ({ RuleScenario }) => {
      for (const scenario of rule.scenarii) {
        RuleScenario(scenario.description, () => {
          // no steps: only the rule and its scenarios matter here
        });
      }
    });
  }
});
