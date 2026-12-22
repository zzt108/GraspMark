import { describe, expect, it } from 'vitest';
import { parseCatalog } from './featureRuleCatalog';
import { renderOverview } from './rulesOverviewRenderer';

const HEADER =
  '# Rules overview\n\n' +
  'Generated from the feature files. Do not edit by hand: run the tests with UPDATE_RULES_OVERVIEW=1 to regenerate.\n\n';
const TABLE_HEAD = '| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |\n|---|---|---|---|---|---|---|\n';

describe('renderOverview', () => {
  it('lists tested and untested rules with counts and escapes the pipe', () => {
    const text = [
      'Feature: X',
      '  Rule: A.Tested',
      '    Covers a | b.',
      '',
      '    Scenario Outline: S',
      '      Given a step <n>',
      '',
      '      Examples:',
      '        | n |',
      '        | 1 |',
      '        | 2 |',
      '        | 3 |',
      '',
      '  Rule: A.Missing',
      '    Nothing yet.',
    ].join('\n');

    expect(renderOverview(parseCatalog([{ relativePath: 'A.feature', text }]))).toBe(
      HEADER +
        '✅ 1 · ◐ 0 · ❌ 1 · ⛔ 0 · 🐞 0\n\n## A\n\n' +
        TABLE_HEAD +
        '| A.Tested | Covers a \\| b. | ✅ | 1 | 3 |  | A.feature |\n' +
        '| A.Missing | Nothing yet. | ❌ | 0 | 0 |  | A.feature |\n',
    );
  });

  it('shows partial, deprecated and defect rules per area', () => {
    const text = [
      'Feature: Y',
      '  @partial',
      '  Rule: B.Part',
      '    Partly covered.',
      '    Gaps: the empty case',
      '',
      '    Scenario: S',
      '      Given a step',
      '',
      '  @deprecated',
      '  Rule: B.Old',
      '    Retired.',
      '',
      '  @defect',
      '  Rule: B.Bug',
      '    Known to be wrong.',
      '',
      '    Scenario: T',
      '      Given a step',
    ].join('\n');

    expect(renderOverview(parseCatalog([{ relativePath: 'B.feature', text }]))).toBe(
      HEADER +
        '✅ 1 · ◐ 1 · ❌ 0 · ⛔ 1 · 🐞 1\n\n## B\n\n' +
        TABLE_HEAD +
        '| B.Part | Partly covered. | ◐ | 1 | 1 | the empty case | B.feature |\n' +
        '| B.Old | Retired. | ⛔ | 0 | 0 |  | B.feature |\n' +
        '| B.Bug | Known to be wrong. | ✅ 🐞 | 1 | 1 |  | B.feature |\n',
    );
  });
});
