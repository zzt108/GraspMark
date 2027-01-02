/** What the name of a question file says. Knows neither VS Code nor the disk. */

/**
 * `X-dialogue.md` has the number 1, `X-dialogue-2.md` the number 2. Nothing for another name. The number stays a text, so
 * that a voice says it as the name has it. `before` is all that stands in front of `-dialogue`.
 */
export function questionName(file: string): { before: string; number: string } | undefined {
	const [, before, number = '1'] = /^(.*)-dialogue(?:-(\d+))?\.md$/i.exec(file) ?? [];
	return before === undefined ? undefined : { before, number };
}
