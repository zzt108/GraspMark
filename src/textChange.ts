/** The smallest change between two texts. Used by the host and by the page; knows neither editor. */

export interface TextChange {
	/** The range of the old text that is replaced, in code units. */
	from: number;
	to: number;
	insert: string;
}

/** Whether a range that starts or ends here would cut a CRLF or a character of two code units. */
function cutsCharacter(text: string, at: number): boolean {
	const before = text.charCodeAt(at - 1);
	const after = text.charCodeAt(at);
	const crlf = before === 0x0d && after === 0x0a;
	const surrogatePair = before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff;
	return crlf || surrogatePair;
}

/** `undefined` for equal texts. */
export function smallestChange(before: string, after: string): TextChange | undefined {
	if (before === after) return undefined;
	const shorter = Math.min(before.length, after.length);

	let start = 0;
	while (start < shorter && before[start] === after[start]) start++;
	while (start > 0 && (cutsCharacter(before, start) || cutsCharacter(after, start))) start--;

	let end = 0;
	while (end < shorter - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
	while (end > 0 && (cutsCharacter(before, before.length - end) || cutsCharacter(after, after.length - end))) end--;

	return { from: start, to: before.length - end, insert: after.slice(start, after.length - end) };
}
