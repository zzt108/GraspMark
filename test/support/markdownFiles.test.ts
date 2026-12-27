import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROOT_PACKAGE_JSON } from './paths';

interface Entry {
	key?: string;
	mac?: string;
	command: string;
	when: string;
}

const { contributes } = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as {
	contributes: { customEditors: { viewType: string }[]; menus: { 'editor/title': Entry[] }; keybindings: Entry[] };
};
const buttons = contributes.menus['editor/title'];
const keys = contributes.keybindings;
/** The view of the button's own tab group; `graspmark.formattedViewActive` is the same for all groups. */
const CONDITION = /^\(resourceLangId == markdown \|\| resourceExtname =~ \/(.+)\/(i?)\) && activeCustomEditorId (==|!=) '(.+)'$/;

/** VS Code gives some `.md` files another language, such as `SKILL.md`. */
describe('the buttons of the switch', () => {
	it('are three, beside the entry of the settings', () => {
		expect(buttons.map(({ command }) => command)).toEqual([
			'graspmark.openFormattedView',
			'graspmark.openPlainText',
			'markdown.showPreviewToSide',
			'graspmark.openSettings',
		]);
	});

	it.each(buttons)('$command looks at the ending of the name too: $when', ({ when }) => {
		const [, pattern, flags, , view] = CONDITION.exec(when) ?? [];
		expect(pattern, when).toBeDefined();
		const ending = new RegExp(pattern!, flags);
		expect(['.md', '.MD', '.mdx', '.amd', '.txt'].filter((name) => ending.test(name))).toEqual(['.md', '.MD']);
		expect(view).toBe(contributes.customEditors[0]!.viewType);
	});

	it('show the way to the other view', () => {
		expect(buttons.map(({ when }) => CONDITION.exec(when)?.[3])).toEqual(['!=', '==', '==', '==']);
	});
});

/** They ask for the active tab. `resource...` would belong to the place that has the focus, such as the Explorer. */
describe('the keys of the switch', () => {
	const TO_FORMATTED = /^\(activeEditorAvailableEditorIds =~ \/(.+)\/ \|\| \(editorLangId == markdown && !notebookEditorFocused\)\) && !graspmark\.formattedViewActive$/;

	it('are the same key for both directions', () => {
		expect(keys.map(({ command, key, mac }) => ({ command, key, mac }))).toEqual([
			{ command: 'graspmark.openFormattedView', key: 'shift+alt+v', mac: undefined },
			{ command: 'graspmark.openPlainText', key: 'shift+alt+v', mac: undefined },
		]);
	});

	// A Markdown cell of a notebook has the language Markdown too.
	it('go to the formatted view when the active tab can be opened there, and leave notebooks alone', () => {
		const pattern = TO_FORMATTED.exec(keys[0]!.when)?.[1];
		expect(pattern, keys[0]!.when).toBeDefined();
		const offered = new RegExp(pattern!);
		const view = contributes.customEditors[0]!.viewType;
		const lists = [view, `default,${view}`, `${view},default`, 'default', '', `${view}er`, `my.${view}`];
		expect(lists.filter((list) => offered.test(list))).toEqual(lists.slice(0, 3));
	});

	it('go to the plain text whenever the formatted view is active', () => {
		expect(keys[1]!.when).toBe('graspmark.formattedViewActive');
	});
});
