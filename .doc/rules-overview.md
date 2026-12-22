# Rules overview

Generated from the feature files. Do not edit by hand: run the tests with UPDATE_RULES_OVERVIEW=1 to regenerate.

✅ 3 · ◐ 1 · ❌ 0 · ⛔ 0 · 🐞 0

## Meta

| ID | Rule | Status | Scenarios | Cases | Gaps | Feature |
|---|---|---|---|---|---|---|
| Meta.FeatureStructure | Every feature file parses, and every scenario is inside a `Rule:`. | ✅ | 4 | 4 |  | Meta.feature |
| Meta.FeatureRuleIds | Every `Rule:` in the feature files is titled with an ID `<Area>.<RuleName>`, unique across all feature files. | ✅ | 3 | 3 |  | Meta.feature |
| Meta.RuleStatusDerived | A rule with scenarios is ✅, one without is ❌; `@partial` makes it ◐ and requires at least one scenario and a `Gaps:` line; `@deprecated` makes it ⛔ and allows no scenarios; `@defect` adds 🐞. | ✅ | 9 | 9 |  | Meta.feature |
| Meta.OverviewCurrent | `.doc/rules-overview.md` equals the overview rendered from the feature files (line endings ignored); `UPDATE_RULES_OVERVIEW=1` rewrites it. | ◐ | 3 | 3 | the UPDATE_RULES_OVERVIEW rewrite, the stale or missing file message and the line-ending normalisation are checked by hand only. | Meta.feature |
