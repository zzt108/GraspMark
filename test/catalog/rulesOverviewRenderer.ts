import type { FeatureCatalog, FeatureRule, RuleCoverage } from './featureRuleCatalog';

export const UPDATE_ENVIRONMENT_VARIABLE = 'UPDATE_RULES_OVERVIEW';

const SYMBOL: Record<RuleCoverage, string> = { tested: '✅', partial: '◐', deprecated: '⛔', untested: '❌' };

/** Renders the rules overview Markdown from a catalog: "\n" line endings, deterministic order. */
export function renderOverview(catalog: FeatureCatalog): string {
  let out = '# Rules overview\n\n';
  out += `Generated from the feature files. Do not edit by hand: run the tests with ${UPDATE_ENVIRONMENT_VARIABLE}=1 to regenerate.\n\n`;
  out += totals(catalog.rules);

  const areas = new Map<string, FeatureRule[]>(); // Map keeps first-occurrence order
  for (const rule of catalog.rules) {
    const area = areaOf(rule.id);
    areas.set(area, [...(areas.get(area) ?? []), rule]);
  }

  for (const [area, rules] of areas) {
    out += `\n## ${escape(area)}\n\n`;
    out += '| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |\n';
    out += '|---|---|---|---|---|---|---|\n';
    for (const rule of rules) {
      const cells = [
        escape(rule.id),
        escape(rule.wording),
        statusCell(rule),
        String(rule.scenarioCount),
        String(rule.caseCount),
        escape(rule.gaps ?? ''),
        escape(rule.file),
      ];
      out += `| ${cells.join(' | ')} |\n`;
    }
  }
  return out;
}

function totals(rules: readonly FeatureRule[]): string {
  const count = (c: RuleCoverage) => rules.filter((r) => r.coverage === c).length;
  const defects = rules.filter((r) => r.hasDefect).length;
  return `✅ ${count('tested')} · ◐ ${count('partial')} · ❌ ${count('untested')} · ⛔ ${count('deprecated')} · 🐞 ${defects}\n`;
}

function statusCell(rule: FeatureRule): string {
  const symbol = SYMBOL[rule.coverage];
  return rule.hasDefect ? `${symbol} 🐞` : symbol;
}

function areaOf(id: string): string {
  const dot = id.indexOf('.');
  return dot > 0 ? id.slice(0, dot) : id;
}

function escape(text: string): string {
  return text.replaceAll('|', '\\|');
}
