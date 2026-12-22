import { AstBuilder, Errors, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator, type Rule } from '@cucumber/messages';

/** A feature file as text, identified by its path relative to the features folder. */
export type FeatureSource = { relativePath: string; text: string };

export type RuleCoverage = 'tested' | 'partial' | 'untested' | 'deprecated';

export const PARTIAL_TAG = '@partial';
export const DEFECT_TAG = '@defect';
export const DEPRECATED_TAG = '@deprecated';
const GAPS_PREFIX = 'Gaps:';

/** One `Rule:` block: its ID (the title), description, tags and scenario counts. */
export class FeatureRule {
  constructor(
    readonly id: string,
    readonly file: string,
    readonly line: number,
    readonly tags: readonly string[],
    readonly descriptionLines: readonly string[],
    readonly scenarioCount: number,
    readonly caseCount: number,
  ) {}

  /** Derived: scenarios give tested, none give untested; @partial and @deprecated override. */
  get coverage(): RuleCoverage {
    if (this.tags.includes(DEPRECATED_TAG)) return 'deprecated';
    if (this.tags.includes(PARTIAL_TAG)) return 'partial';
    return this.scenarioCount > 0 ? 'tested' : 'untested';
  }

  get hasDefect(): boolean {
    return this.tags.includes(DEFECT_TAG);
  }

  /** Text after "Gaps:" in the description, or null when there is none. */
  get gaps(): string | null {
    const line = this.descriptionLines.find((l) => l.startsWith(GAPS_PREFIX));
    const text = line?.slice(GAPS_PREFIX.length).trim();
    return text ? text : null;
  }

  /** The description without the Gaps line, joined with spaces. */
  get wording(): string {
    return this.descriptionLines.filter((l) => !l.startsWith(GAPS_PREFIX)).join(' ');
  }
}

export type FeatureCatalog = { rules: FeatureRule[]; problems: string[] };

/** Reads the rule catalog out of feature files with the official Gherkin parser. */
export function parseCatalog(sources: Iterable<FeatureSource>): FeatureCatalog {
  const rules: FeatureRule[] = [];
  const problems: string[] = [];

  for (const source of sources) {
    const parser = new Parser(new AstBuilder(IdGenerator.incrementing()), new GherkinClassicTokenMatcher());
    let feature;
    try {
      feature = parser.parse(source.text).feature;
    } catch (error) {
      problems.push(`${source.relativePath}:${errorLine(error)}: not valid Gherkin.`);
      continue;
    }
    if (!feature) {
      continue;
    }
    for (const child of feature.children) {
      if (child.scenario) {
        const s = child.scenario;
        problems.push(`${source.relativePath}:${s.location.line}: scenario "${s.name}" is not inside a Rule.`);
      } else if (child.rule) {
        rules.push(toFeatureRule(source.relativePath, child.rule));
      }
    }
  }

  return { rules, problems };
}

function errorLine(error: unknown): number {
  if (error instanceof Errors.GherkinException) {
    const first = error.errors?.[0];
    const fromFirst = first instanceof Errors.GherkinException ? first.location?.line : undefined;
    return fromFirst ?? error.location?.line ?? 0;
  }
  throw error;
}

function toFeatureRule(file: string, rule: Rule): FeatureRule {
  const scenarios = rule.children.flatMap((c) => (c.scenario ? [c.scenario] : []));
  const cases = scenarios.reduce(
    (sum, s) => sum + (s.examples.length > 0 ? s.examples.reduce((n, e) => n + e.tableBody.length, 0) : 1),
    0,
  );
  const description = (rule.description ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  return new FeatureRule(
    rule.name,
    file,
    rule.location.line,
    rule.tags.map((t) => t.name),
    description,
    scenarios.length,
    cases,
  );
}
