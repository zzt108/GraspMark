import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ROOT_PACKAGE_JSON } from './paths.ts';
import { QuestionScript, SHELLS } from './questionScripts.ts';

interface Setting {
	enum?: string[];
	default: string;
}
const { contributes } = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as {
	contributes: { configuration: { properties: Record<string, Setting> } };
};
const settings = Object.entries(contributes.configuration.properties);

let script: QuestionScript;
afterEach(() => script.close());

describe.each(SHELLS)('the script for %s', (shell) => {
	it('knows the settings of the extension, their values and their defaults', async () => {
		script = new QuestionScript(shell);
		const said = async () => (await script.say('settings', script.project)).trimEnd().split('\n').map((line) => line.trimEnd());
		expect(await said()).toEqual(settings.map(([name, one]) => `${name} (default): ${one.default}`.trimEnd()));

		// Every value once, together with those of the other settings.
		const most = Math.max(...settings.map(([, one]) => one.enum?.length ?? 1));
		for (let at = 0; at < most; at++) {
			const values = settings.map(([name, one]) => [name, one.enum ? one.enum[at % one.enum.length]! : 'docs'] as const);
			script.writeSettings('user', JSON.stringify(Object.fromEntries(values), null, '\t'));
			expect(await said()).toEqual(values.map(([name, value]) => `${name} (user): ${value}`));
		}
	}, 30_000);

	it('ends with an error code when it cannot do what it should', async () => {
		script = new QuestionScript(shell);
		const file = join(script.project, 'a.md');
		const missing = join(script.project, 'missing.md');
		const noHeading = join(script.project, 'no heading.md');
		writeFileSync(file, '> waiting\n# Round 1\n');
		writeFileSync(noHeading, '> waiting\n');
		const runs = [
			[],
			['check'],
			['check', missing],
			['written', missing],
			['written', noHeading],
			['watch', file],
			['watch', file, '# Round 1'],
			['take', file],
			['take', file, '# Round 1'],
			['take', missing, '# Round 1', '> done'],
			['settings', missing],
			['Check', file],
			['other', file],
		];
		const ended = await Promise.all(
			runs.map(async (args) => {
				const { code, out, errors } = await script.run(...args);
				return { args, failed: code !== 0, printed: out.toString(), explained: errors !== '' };
			}),
		);
		expect(ended).toEqual(runs.map((args) => ({ args, failed: true, printed: '', explained: true })));
		expect(readFileSync(file, 'utf8')).toBe('> waiting\n# Round 1\n');
	}, 30_000);

	it('keeps two files of the same name apart', async () => {
		script = new QuestionScript(shell);
		const [one, two] = ['one', 'two'].map((folder) => {
			mkdirSync(join(script.project, folder));
			return join(script.project, folder, 'a b é.md');
		}) as [string, string];
		writeFileSync(one, '> waiting\n# R\n- [x] a <!-- graspmark:send -->\n');
		writeFileSync(two, '> waiting\n# R\n- [ ] a <!-- graspmark:send -->\n');
		await script.say('written', two);
		await script.say('written', one);
		writeFileSync(two, '> waiting\n# R\n- [x] a <!-- graspmark:send -->\n');
		expect(await script.say('watch', two, '# R')).toMatch(/^answered: /);
	}, 30_000);
});
