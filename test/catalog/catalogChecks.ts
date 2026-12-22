import { DEPRECATED_TAG, PARTIAL_TAG, type FeatureCatalog } from './featureRuleCatalog';

/** Pure consistency checks over a parsed catalog. Each message names file:line and the ID where there is one. */
export function allProblems(catalog: FeatureCatalog): string[] {
  return [...structure(catalog), ...ruleIds(catalog), ...ruleStatus(catalog)];
}

/** Every feature file parses, and every scenario is inside a Rule (found while parsing). */
export function structure(catalog: FeatureCatalog): string[] {
  return catalog.problems;
}

/** @partial needs a scenario and a "Gaps:" line; @deprecated allows no scenarios. */
export function ruleStatus(catalog: FeatureCatalog): string[] {
  const problems: string[] = [];
  for (const rule of catalog.rules) {
    const where = `${rule.file}:${rule.line}: rule "${rule.id}"`;
    if (rule.tags.includes(PARTIAL_TAG)) {
      if (rule.scenarioCount === 0) problems.push(`${where} is ${PARTIAL_TAG} but has no scenario.`);
      if (rule.gaps === null) problems.push(`${where} is ${PARTIAL_TAG} but has no "Gaps:" line.`);
    }
    if (rule.tags.includes(DEPRECATED_TAG) && rule.scenarioCount > 0) {
      problems.push(`${where} is ${DEPRECATED_TAG} but has scenarios.`);
    }
  }
  return problems;
}

const VALID_RULE_ID = /^[A-Z][A-Za-z0-9]*\.[A-Z][A-Za-z0-9]*$/;

/** Every rule is titled `<Area>.<RuleName>`, and the ID is unique across all files. */
export function ruleIds(catalog: FeatureCatalog): string[] {
  const problems: string[] = [];
  const byId = new Map<string, string[]>();
  for (const rule of catalog.rules) {
    if (!VALID_RULE_ID.test(rule.id)) {
      problems.push(`${rule.file}:${rule.line}: invalid rule ID "${rule.id}" (expected <Area>.<RuleName>).`);
      continue;
    }
    byId.set(rule.id, [...(byId.get(rule.id) ?? []), `${rule.file}:${rule.line}`]);
  }
  for (const [id, locations] of byId) {
    if (locations.length > 1) problems.push(`duplicate rule ID "${id}": ${locations.join(' and ')}.`);
  }
  return problems;
}
