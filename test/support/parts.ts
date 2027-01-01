/**
 * The scenarios of a feature file run one after the other in one worker, which takes minutes for a big one. So
 * `vitest.config.ts` starts its steps file in several projects side by side, each with a part of the scenarios.
 */
export const PARTS = 6;
/** The rules of the skill's scripts: their steps mostly wait for other programs, so more of them fit side by side. */
export const SKILL_PARTS = 12;
/**
 * PlantUML stops a drawing after 10 seconds, and a busy computer can bring a good one there. So at most 3 programs of the
 * tests draw at once: these parts, and `ownDiagrams.check.ts`.
 */
export const DIAGRAM_PARTS = 2;
/** For the name of a project, such as "page-1" or "page-diagram-1", or the name without its number. */
export function partCount(project: string): number {
	if (/^skill\b/.test(project)) return SKILL_PARTS;
	return /-diagram\b/.test(project) ? DIAGRAM_PARTS : PARTS;
}
/** Holds the number of the part and of all parts, such as "0/6". */
export const PART_VARIABLE = 'GRASPMARK_PART';
/** Names the one shell whose script is tested. Without it, both are. */
export const SHELL_VARIABLE = 'GRASPMARK_SHELL';

/** Deals the scenarios of all rules out like cards, so that a big rule does not fill one part. */
export function partOf<R extends { readonly scenarii: readonly unknown[] }>(rules: readonly R[], part: number, parts = PARTS): { rule: R; scenarii: R['scenarii'] }[] {
	let index = 0;
	return rules
		.map((rule) => ({ rule, scenarii: rule.scenarii.filter(() => index++ % parts === part) }))
		.filter(({ scenarii }) => scenarii.length);
}
