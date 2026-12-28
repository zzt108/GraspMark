/** Texts of addresses: safe to show, and without their codes. The host and the page both use it. */

const LONGEST = 200;

/**
 * VS Code turns `[text](command:...)` in a message into a link that runs the command. Line breaks and signs that
 * change the direction of the text could write a hint of their own, or hide where the address ends.
 */
const UNSAFE = /[[\]\p{Cc}\p{Bidi_Control}\u2028\u2029]/u;

/**
 * An address, or the name of a heading, for a message or a hint. Unsafe signs appear as `%5B` and so on.
 * What is longer than 200 letters is cut in the middle, because the start alone can mislead: `https://a@b/` leads to
 * `b`. It is only to be read: it can differ from the real address.
 */
export function shownAddress(address: string): string {
	// Goes by whole signs, so no emoji of two halves and no code is cut in its middle.
	// The middle of a very long one, such as an image in an address, is not looked at: it does not show.
	const read = address.length > 4 * LONGEST ? address.slice(0, 2 * LONGEST) + address.slice(-2 * LONGEST) : address;
	const signs = Array.from(read, (sign) => {
		const text = UNSAFE.test(sign) ? encodeURIComponent(sign) : sign;
		return { text, length: text === sign ? 1 : text.length };
	});
	const textOf = (some: typeof signs) => some.map(({ text }) => text).join('');
	if (signs.reduce((sum, { length }) => sum + length, 0) <= LONGEST) return textOf(signs);
	/** How many of these signs fit into one half. */
	const fitting = (some: typeof signs) => {
		let length = 0;
		return some.findIndex((sign) => (length += sign.length) > LONGEST / 2);
	};
	const [start, end] = [fitting(signs), fitting([...signs].reverse())];
	return `${textOf(signs.slice(0, start))}…${textOf(signs.slice(signs.length - end))}`;
}

/** The codes of one sign in UTF-8: one to four bytes, by what the first one says. */
const CODED_SIGN =
	/%[0-7][\da-f]|%[cd][\da-f]%[89ab][\da-f]|%e[\da-f](?:%[89ab][\da-f]){2}|%f[0-7](?:%[89ab][\da-f]){3}/gi;

/**
 * The text with `%20` and the like resolved. A `%` that begins no valid sign stays as it is.
 * Never call it twice for one address: `%255C` means `%5C`, and not `\`.
 */
export function resolvedOnce(text: string): string {
	return text.replace(CODED_SIGN, (codes) => {
		try {
			return decodeURIComponent(codes);
		} catch {
			// It looks like a sign, but UTF-8 does not allow it.
			return codes;
		}
	});
}
