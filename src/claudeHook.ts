/**
 * The adapter for the settings of Claude Code: puts the check of diagrams there as a hook, which Claude Code runs after
 * Claude has written a file. The settings belong to the user, so Graspmark only inserts this entry, and every other
 * character stays. No error holds a piece of the settings. Knows no VS Code.
 */
import { promises } from 'fs';
import { findNodeAtLocation, type Node, parseTree } from 'jsonc-parser';
import { dirname, resolve } from 'path';
import { ifThere, withPatience } from './bridge/outside';
import { keyOf } from './questionPlaces';
import { replaceWhole } from './wholeFile';

const COMMAND = 'check-edit';
/** Another program can change the file between the reading and the writing. So often Graspmark reads it again. */
const TRIES = 3;
const BYTE_ORDER_MARK = '\uFEFF';

/** Why Graspmark leaves the settings alone. The text is for the user. */
export class UnusableSettings extends Error {}

/** The user has written nothing there yet. */
const isBlank = (settings: string) => !settings.trim();

const entryFor = (bridge: string) => ({
	matcher: 'Write|Edit',
	hooks: [{ type: 'command', command: 'node', args: [bridge, COMMAND], timeout: 60 }],
});

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Also an entry that the user has changed, for example into one line for a shell. */
function runsCheck(hook: unknown, bridge: string): boolean {
	if (!isObject(hook)) return false;
	const words = [hook.command, ...(Array.isArray(hook.args) ? hook.args : [])].filter((word): word is string => typeof word === 'string');
	return words.some((word) => keyOf(word).includes(keyOf(bridge))) && words.some((word) => word.includes(COMMAND));
}

/** The settings, as text, as an object. Stops if they are none. */
function objectIn(settings: string): Record<string, unknown> {
	if (isBlank(settings)) return {};
	let whole: unknown;
	try {
		whole = JSON.parse(settings.replace(/^\uFEFF/, ''));
	} catch {
		// The error would quote the settings.
		throw new UnusableSettings('The file is no valid JSON.');
	}
	if (!isObject(whole)) throw new UnusableSettings('The file holds no JSON object.');
	return whole;
}

/** Whether the settings, as text, have the hook. Stops if they have a form that Graspmark does not know. */
function hasHook(settings: string, bridge: string): boolean {
	const { hooks = {} } = objectIn(settings);
	const { PostToolUse: entries = [] } = isObject(hooks) ? hooks : { PostToolUse: null };
	if (!Array.isArray(entries) || !entries.every((entry) => isObject(entry) && Array.isArray(entry.hooks))) {
		throw new UnusableSettings('Its part "hooks" has a form that Graspmark does not know.');
	}
	return entries.some((entry) => entry.hooks.some((hook: unknown) => runsCheck(hook, bridge)));
}

/** Puts `member` behind the last one of the object or the list, in the style of the file. Changes no other character. */
function insertInto(text: string, place: Node, member: (indent: string) => string): string {
	const lineEnd = text.includes('\r\n') ? '\r\n' : '\n';
	const unit = /^[ \t]+(?=\S)/m.exec(text)?.[0] ?? '  ';
	const before = (offset: number) => text.slice(text.lastIndexOf('\n', offset - 1) + 1, offset);
	const outer = /^[ \t]*/.exec(before(place.offset))![0];
	const last = place.children![place.children!.length - 1];
	const isOnOwnLine = last && !before(last.offset).trim() && before(last.offset) !== '';
	const inner = isOnOwnLine ? before(last.offset) : outer + unit;
	const at = last ? last.offset + last.length : place.offset + 1;
	const isEndOnOwnLine = text.slice(at, place.offset + place.length - 1).includes('\n');
	const added = [
		last ? ',' : '',
		`\n${member(unit)}`.replace(/\n/g, lineEnd + inner),
		isEndOnOwnLine ? '' : lineEnd + outer,
	].join('');
	return text.slice(0, at) + added + text.slice(at);
}

/** The settings with the hook. */
export function withHook(settings: string, bridge: string): string {
	if (hasHook(settings, bridge)) return settings;
	const mark = settings.startsWith(BYTE_ORDER_MARK) ? BYTE_ORDER_MARK : '';
	const text = isBlank(settings) ? '{}\n' : settings.slice(mark.length);
	const root = parseTree(text)!;
	const entry = entryFor(bridge);
	const [hooks, list] = [['hooks'], ['hooks', 'PostToolUse']].map((path) => findNodeAtLocation(root, path));
	const [place, name, value]: [Node, string | undefined, unknown] = list
		? [list, undefined, entry]
		: hooks
			? [hooks, 'PostToolUse', [entry]]
			: [root, 'hooks', { PostToolUse: [entry] }];
	const label = name ? `${JSON.stringify(name)}: ` : '';
	const changed = mark + insertInto(text, place, (indent) => label + JSON.stringify(value, null, indent));
	// As when the file has "hooks" twice: then only the last one counts.
	if (!hasHook(changed, bridge)) throw new UnusableSettings('Its part "hooks" has a form that Graspmark does not know.');
	return changed;
}

/** Nothing if there is no file. Stops if the bytes are no UTF-8, because they would not come back the same. */
async function readSettings(file: string): Promise<string | undefined> {
	const bytes = await withPatience(() => ifThere(promises.readFile(file)));
	if (!bytes) return undefined;
	try {
		return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
	} catch {
		throw new UnusableSettings('The file is no UTF-8 text.');
	}
}

/** The file to which a link leads, also when that one is not there yet. */
async function realFile(path: string): Promise<string> {
	const real = await ifThere(promises.realpath(path));
	if (real !== undefined) return real;
	const target = await ifThere(promises.readlink(path));
	return target === undefined ? path : realFile(resolve(dirname(path), target));
}

/** The settings of Claude Code, empty if there is no file. Fails if Graspmark cannot use them. */
export const settingsIn = async (settingsFile: string) => objectIn((await readSettings(settingsFile)) ?? '');

/** Whether the settings of Claude Code have the hook. Fails if Graspmark cannot use them. */
export async function isHookThere(settingsFile: string, bridge: string): Promise<boolean> {
	const settings = await readSettings(settingsFile);
	return settings !== undefined && hasHook(settings, bridge);
}

/** Fails if the hook is not in the settings afterwards. Then the file is as it was. */
export async function installHook(settingsFile: string, bridge: string): Promise<void> {
	const file = await realFile(settingsFile);
	await promises.mkdir(dirname(file), { recursive: true });
	for (let count = 0; count < TRIES; count++) {
		const settings = await readSettings(file);
		const changed = withHook(settings ?? '', bridge);
		if (changed === settings) return;
		// The settings can hold a key, so nobody else may read the new file who could not read the old one.
		const mode = (await ifThere(promises.stat(file)))?.mode;
		if (await replaceWhole(file, changed, async () => (await readSettings(file)) === settings, mode)) return;
	}
	throw new UnusableSettings('Another program kept changing the file.');
}
