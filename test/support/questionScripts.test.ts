import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { ROOT_PACKAGE_JSON } from './paths.ts';
import { QuestionScript, SHELLS } from './questionScripts.ts';

interface Setting {
	enum?: string[];
	default: string;
}
const { contributes } = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as {
	contributes: { configuration: { properties: Record<string, Setting> } };
};
/** Only those that the skill reads. */
const settings = Object.entries(contributes.configuration.properties).filter(([name]) => name.startsWith('graspmark.questions.'));

const NEEDED = 'a command and a file are needed';
const round = (box: ' ' | 'x', rest = '') => `> waiting\n# R\n${rest}- [${box}] a <!-- graspmark:send -->\n`;

function open(shell: (typeof SHELLS)[number]): QuestionScript {
	const script = new QuestionScript(shell);
	onTestFinished(() => script.close());
	return script;
}

describe.each(SHELLS)('the script for %s', (shell) => {
	it('knows the settings of the extension, their values and their defaults', async () => {
		const script = open(shell);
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
		const script = open(shell);
		const file = join(script.project, 'a.md');
		const missing = join(script.project, 'missing.md');
		const noHeading = join(script.project, 'no heading.md');
		writeFileSync(file, '> waiting\n# Round 1\n');
		writeFileSync(noHeading, '> waiting\n- [ ] a <!-- graspmark:send -->\n');
		// The done box is missing, inside a code block, or ticked in advance.
		const wrongBox = ['# R\n', `# R\n\`\`\`\n${round(' ')}`, round('x')].map((text, at) => {
			const path = join(script.project, `wrong box ${at}.md`);
			writeFileSync(path, text.startsWith('>') ? text : `> waiting\n${text}`);
			return path;
		});
		const runs = [
			[NEEDED, []],
			[NEEDED, ['check']],
			// The words of the system, which can be in another language.
			['missing.md', ['check', missing]],
			['missing.md', ['written', missing]],
			['the file has no line that begins with "# "', ['written', noHeading]],
			...wrongBox.map((path, at) => [`it is: ${['none', 'none', 'ticked'][at]}`, ['written', path]] as const),
			['the heading is needed', ['watch', file]],
			['run "written" first', ['watch', file, '# Round 1']],
			['the heading is needed', ['take', file]],
			['the state line is needed', ['take', file, '# Round 1']],
			['missing.md', ['take', missing, '# Round 1', '> done']],
			['the project folder does not exist', ['settings', missing]],
			['unknown command: Check', ['Check', file]],
			['unknown command: other', ['other', file]],
		] as const;
		const ended = await Promise.all(
			runs.map(async ([reason, args]) => {
				const { code, out, errors } = await script.run(...args);
				// PowerShell breaks long lines.
				const why = errors.replaceAll(/\r?\n/g, '').includes(reason) ? reason : errors;
				return { args, failed: code !== 0, printed: out.toString(), why };
			}),
		);
		expect(ended).toEqual(runs.map(([why, args]) => ({ args, failed: true, printed: '', why })));
		expect(readFileSync(file, 'utf8')).toBe('> waiting\n# Round 1\n');
	}, 30_000);

	it('keeps two files of the same name apart', async () => {
		const script = open(shell);
		const [one, two] = ['one', 'two'].map((folder) => {
			mkdirSync(join(script.project, folder));
			return join(script.project, folder, 'a b é.md');
		}) as [string, string];
		writeFileSync(two, round('x'));
		await script.say('take', two, '# R', '> done');
		writeFileSync(one, round(' ', 'one\n'));
		await script.say('written', one);
		const watching = script.watch(two, '# R');
		expect(await script.goesOn()).toBe(true);
		writeFileSync(two, round('x', 'later\n'));
		expect(await watching).toMatch(/^answered: /);
	}, 30_000);

	it('understands a file with Windows line ends', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		const lines = (box: ' ' | 'x') => round(box, '```\ncode\n```\n').replaceAll('\n', '\r\n');
		writeFileSync(file, lines(' '));
		expect((await script.say('check', file)).trimEnd()).toBe('empty');
		await script.say('written', file);
		const watching = script.watch(file, '# R');
		expect(await script.goesOn()).toBe(true);
		writeFileSync(file, lines('x'));
		expect(await watching).toMatch(/^answered: /);
	}, 30_000);

	it('keeps what is saved while it reads the answers', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round('x'));
		const { code, out } = await script.runWithSave(file, round('x', 'later\n'), 'take', file, '# R', '> done');
		expect(script.wasSaved).toBe(true);
		expect({ code, printed: out.toString() }).toEqual({ code: 0, printed: round('x', 'later\n') });
		expect(readFileSync(file, 'utf8')).toBe(round('x', 'later\n').replace('> waiting', '> done'));
	}, 30_000);

	it('gives no answers when the user pauses while it reads them', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round('x'));
		const { code, out } = await script.runWithSave(file, round(' '), 'take', file, '# R', '> done');
		expect(script.wasSaved).toBe(true);
		expect({ code, printed: out.toString().trimEnd() }).toEqual({ code: 4, printed: `paused: ${file}` });
		expect(readFileSync(file, 'utf8')).toBe(round(' '));
	}, 30_000);

	it('waits for the next "Send" after a pause, also when nothing but the tick comes back', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round(' '));
		await script.say('written', file);
		expect((await script.run('take', file, '# R', '> done')).code).toBe(4);
		const watching = script.watch(file, '# R');
		expect(await script.goesOn()).toBe(true);
		writeFileSync(file, round('x'));
		expect(await watching).toMatch(/^answered: /);
	}, 30_000);

	it('notices a pause when the whole file was emptied before it watches', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round('x'));
		await script.say('take', file, '# R', '> done');
		writeFileSync(file, '');
		expect(await script.say('watch', file, '# R')).toMatch(/^paused: /);
	}, 30_000);

	it('notices the answer when the remembered text is gone', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round(' '));
		await script.say('written', file);
		const watching = script.watch(file, '# R');
		expect(await script.goesOn()).toBe(true);
		expect(script.forget()).toBe(1);
		writeFileSync(file, round('x'));
		expect(await watching).toMatch(/^answered: /);
	}, 30_000);

	it('does not take an answer as read when it cannot write the file', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round(' '));
		await script.say('written', file);
		writeFileSync(file, round('x'));
		chmodSync(file, 0o444);
		const { code, out } = await script.run('take', file, '# R', '> done');
		chmodSync(file, 0o666);
		expect({ failed: code !== 0, printed: out.toString() }).toEqual({ failed: true, printed: '' });
		expect(await script.say('watch', file, '# R')).toMatch(/^answered: /);
	}, 30_000);
});
