/** Which code block holds a script, and whether its text may run. The host and the page both use it. */

/** The programs that can run a script. Also the names of their terminals. */
export type Shell = 'powershell' | 'bash' | 'cmd';

const SHELLS = new Map<string, Shell>([
	['powershell', 'powershell'],
	['pwsh', 'powershell'],
	['ps1', 'powershell'],
	['bash', 'bash'],
	['sh', 'bash'],
	['cmd', 'cmd'],
	['bat', 'cmd'],
]);

/** `language` is what stands behind the fence. Only its first word counts. Nothing if no shell runs this language. */
export function shellOf(language: string): Shell | undefined {
	return SHELLS.get(language.trim().split(/\s/, 1)[0].toLowerCase());
}

/**
 * A sign that does not show, or that looks like the normal space and is none: control signs, half of a sign, and
 * all that Unicode calls ignorable, a format or a space. Tabs and line ends are allowed, and so is U+FE0F directly
 * behind an emoji, which it gives its colours. `Extended_Pictographic` and not `Emoji`: that one has the digits too.
 */
const INVISIBLE_SIGN =
	/(?![\t\n ]|\r\n|(?<=\p{Extended_Pictographic})\uFE0F)[\p{Cc}\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}\p{Z}\u2800]/u;

/**
 * The line of the first invisible sign, counted from 1, or nothing if there is none. Such a script can do something
 * else than the user sees, so it must not run.
 */
export function lineOfInvisibleSign(text: string): number | undefined {
	const found = INVISIBLE_SIGN.exec(text);
	return found ? text.slice(0, found.index).split('\n').length : undefined;
}

/** Whether a text has nothing to run: only spaces and empty lines. */
export const isEmptyScript = (text: string): boolean => !/\S/.test(text);
