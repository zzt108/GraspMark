import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { SHELL_VARIABLE } from './parts.ts';
import { ROOT_PACKAGE_JSON } from './paths.ts';
import { QuestionScript, SHELLS, SOUND } from './questionScripts.ts';

interface Setting {
	enum?: string[];
	default: string;
	scope?: string;
}
const { contributes } = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as {
	contributes: { configuration: { properties: Record<string, Setting> } };
};
/** Only those that the command `settings` prints. The files of the sounds, which a project cannot set, are not among them. */
const settings = Object.entries(contributes.configuration.properties).filter(
	([name, { scope }]) => name.startsWith('graspmark.questions.') && scope !== 'application',
);

/** `vitest.config.ts` runs the tests of both side by side. */
const shells = SHELLS.filter((shell) => shell === (process.env[SHELL_VARIABLE] ?? shell));

const NEEDED = 'a command and a file are needed';
const round = (box: ' ' | 'x', rest = '') => `> waiting\n# R\n${rest}- [${box}] a <!-- graspmark:send -->\n`;

function open(shell: (typeof SHELLS)[number]): QuestionScript {
	const script = new QuestionScript(shell);
	onTestFinished(() => script.close());
	return script;
}

/** Plays `path` as the scripts do, without them. */
const PLAY = {
	bash: (path: string) => `FILE='${path}' powershell.exe -NoProfile -Command '(New-Object Media.SoundPlayer $env:FILE).PlaySync()'\n`,
	// Windows PowerShell reads a script in the code page of the computer.
	PowerShell: (path: string) =>
		`$path = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${Buffer.from(path).toString('base64')}'))
(New-Object Media.SoundPlayer $path).PlaySync()\n`,
};

describe.each(shells)('the false player for %s', (shell) => {
	it('notes a sound, and refuses what the player of Windows refuses', async () => {
		const script = open(shell);
		const [sound, missing, text] = ['csengő ő.wav', 'missing.wav', 'text.wav'].map((name) => join(script.project, name)) as [string, string, string];
		writeFileSync(sound, SOUND);
		writeFileSync(text, 'no sound');
		for (const path of [sound, missing, text, '']) await script.runInstead(PLAY[shell](path));
		expect(script.happened).toEqual([`start ${sound}`, `end ${sound}`, `refused ${missing}`, `refused ${text}`, 'beep']);
	}, 30_000);

	it('notes a wait in the same list, and does not wait so long', async () => {
		const script = open(shell);
		const before = Date.now();
		await script.runInstead(shell === 'bash' ? 'sleep 12\n' : 'Start-Sleep -Seconds 12\n');
		expect(script.happened).toEqual(['wait 12']);
		expect(Date.now() - before).toBeLessThan(10_000);
	}, 30_000);
});

describe.each(shells)('the script for %s', (shell) => {
	it('can be stopped while it watches, and watches again', async () => {
		const script = open(shell);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round(' '));
		await script.say('written', file);
		const stopped = expect(script.watch(file, '# R')).rejects.toThrow('ended with 9');
		expect(await script.goesOn()).toBe(true);
		await script.stopWatching();
		await stopped;
		const watching = script.watch(file, '# R');
		expect(await script.goesOn()).toBe(true);
		writeFileSync(file, round('x'));
		expect(await watching).toMatch(/^answered: /);
	}, 30_000);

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
			['the heading is needed', ['finish', file]],
			['the state line is needed', ['finish', file, '# Round 1']],
			['missing.md', ['finish', missing, '# Round 1', '> done']],
			['the project folder does not exist', ['settings', missing]],
			['the project folder does not exist', ['handoff', missing]],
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

	it('is silent where no sound can be played, and ends without an error', async () => {
		const script = open(shell);
		script.writeSettings('user', '{\n\t"graspmark.questions.sound": "twice"\n}\n');
		const silent = { code: 0, out: Buffer.of(), errors: '' };
		expect(await script.runWithoutSound('another system', 'handoff', script.project)).toEqual(silent);
		expect(script.happened).toEqual([]);
		expect(await script.runWithoutSound('nothing can be played', 'handoff', script.project)).toEqual(silent);
		expect(script.happened.map((line) => line.replace(/ .*\\/, ' '))).toEqual(['refused chord.wav', 'wait 12', 'refused Alarm01.wav']);
	}, 30_000);

	it('keeps what is saved while it writes that the work is finished', async () => {
		const script = open(shell);
		script.writeSettings('user', '{\n\t"graspmark.questions.sound": "off"\n}\n');
		const file = join(script.project, 'a.md');
		writeFileSync(file, round('x'));
		expect(await script.runWithSave(file, round('x', 'later\n'), 'finish', file, '# R', '> done')).toEqual({ code: 0, out: Buffer.of(), errors: '' });
		expect(script.wasSaved).toBe(true);
		expect(readFileSync(file, 'utf8')).toBe(round('x', 'later\n').replace('> waiting', '> done'));
	}, 30_000);

	it('does not take a file that is empty for a moment for a pause when the work is finished', async () => {
		const script = open(shell);
		script.writeSettings('user', '{\n\t"graspmark.questions.sound": "off"\n}\n');
		const file = join(script.project, 'a.md');
		writeFileSync(file, '');
		const { code } = await script.runStepByStep([() => writeFileSync(file, round('x'))], 'finish', file, '# R', '> done');
		expect(code).toBe(0);
		expect(script.happened).toEqual(['wait 1']);
		expect(readFileSync(file, 'utf8')).toBe(round('x').replace('> waiting', '> done'));
	}, 30_000);

	it('finds the settings of the project from a file in a folder of it', async () => {
		const script = open(shell);
		script.writeSettings('user', '{\n\t"graspmark.questions.sound": "once"\n}\n');
		script.writeSettings('project', '{\n\t"graspmark.questions.sound": "off"\n}\n');
		mkdirSync(join(script.project, '.doc', 'é b'), { recursive: true });
		const file = join(script.project, '.doc', 'é b', 'a.md');
		writeFileSync(file, round('x'));
		// As an absolute path, and as one that begins in the folder of the project.
		for (const path of [file, '.doc/é b/a.md']) await script.say('finish', path, '# R', '> done');
		expect(script.happened).toEqual([]);
	}, 30_000);

	it('takes the settings of the user when a file belongs to no project', async () => {
		const script = open(shell);
		const file = join(dirname(script.project), 'a.md');
		writeFileSync(file, round('x'));
		// The same file through a network share: the search has to end there too.
		const share = file.replace(/^([A-Z]):/i, '\\\\localhost\\$1$$');
		for (const path of [file, share]) await script.say('finish', path, '# R', '> done');
		expect(script.happened.filter((line) => line.startsWith('start '))).toHaveLength(2);
	}, 30_000);

	// The extension gives the sound for new questions, so the user would hear each of them twice.
	it.each(['once', 'twice', 'not set'])('`watch` starts no player, with "sound" %s', async (sound) => {
		const script = open(shell);
		if (sound !== 'not set') script.writeSettings('user', `{\n\t"graspmark.questions.sound": "${sound}"\n}\n`);
		const file = join(script.project, 'a.md');
		writeFileSync(file, round(' '));
		await script.say('written', file);
		const watching = script.watch(file, '# R');
		for (let look = 0; look < 3; look++) expect(await script.goesOn()).toBe(true);
		writeFileSync(file, round('x'));
		expect(await watching).toMatch(/^answered: /);
		expect(script.happened.filter((line) => !line.startsWith('wait '))).toEqual([]);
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
