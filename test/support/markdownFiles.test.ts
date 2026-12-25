import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROOT_PACKAGE_JSON } from './paths';

interface Entry {
	command: string;
	when: string;
}

const { contributes } = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as {
	contributes: { menus: { 'editor/title': Entry[] }; keybindings: Entry[] };
};
const entries = [...contributes.menus['editor/title'], ...contributes.keybindings];
const CONDITION = /^\(resourceLangId == markdown \|\| resourceExtname =~ \/(.+)\/(i?)\) && !?graspmark\.formattedViewActive$/;

/** VS Code gives some `.md` files another language, such as `SKILL.md`. */
describe('the buttons and keys of the switch', () => {
	it('are three buttons and two keys', () => {
		expect(entries).toHaveLength(5);
	});

	it.each(entries)('$command looks at the ending of the name too: $when', ({ when }) => {
		const [, pattern, flags] = CONDITION.exec(when) ?? [];
		expect(pattern, when).toBeDefined();
		const ending = new RegExp(pattern!, flags);
		expect(['.md', '.MD', '.mdx', '.amd', '.txt'].filter((name) => ending.test(name))).toEqual(['.md', '.MD']);
	});
});
