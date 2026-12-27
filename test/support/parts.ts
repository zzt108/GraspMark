/**
 * The scenarios of a feature file run one after the other in one worker, which takes minutes for a big one. So
 * `vitest.config.ts` starts its steps file in several projects side by side, each with a part of the scenarios.
 */
export const PARTS = 6;
export const PART_VARIABLE = 'GRASPMARK_PART';

/** Deals the scenarios of all rules out like cards, so that a big rule does not fill one part. */
export function partOf<R extends { readonly scenarii: readonly unknown[] }>(rules: readonly R[], part: number): { rule: R; scenarii: R['scenarii'] }[] {
	let index = 0;
	return rules
		.map((rule) => ({ rule, scenarii: rule.scenarii.filter(() => index++ % PARTS === part) }))
		.filter(({ scenarii }) => scenarii.length);
}
