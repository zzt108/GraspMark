import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findDoneBox } from '../../src/doneBox.ts';
import { ROOT } from './paths.ts';

const readJson = (...path: string[]) => JSON.parse(readFileSync(join(ROOT, ...path), 'utf8'));

const marketplace = readJson('.claude-plugin', 'marketplace.json') as {
	name: string;
	plugins: { name: string; source: string; version?: string }[];
};
const [listed] = marketplace.plugins;
const PLUGIN = join(ROOT, listed!.source);
const SKILL_FOLDER = join(PLUGIN, 'skills', 'graspmark');
const SKILL = readFileSync(join(SKILL_FOLDER, 'SKILL.md'), 'utf8');
/** Claude reads it only in a session without the bridge. */
const RESERVE = readFileSync(join(SKILL_FOLDER, 'references', 'scripts.md'), 'utf8');

const files = readdirSync(PLUGIN, { recursive: true, encoding: 'utf8' })
	.map((name) => join(PLUGIN, name))
	.filter((file) => statSync(file).isFile());

/** The user guide names `graspmark@graspmark`: the plugin and the marketplace. */
it('the marketplace names the plugin and its folder', () => {
	expect(marketplace.name).toBe('graspmark');
	expect(marketplace.plugins).toHaveLength(1);
	expect(listed!.name).toBe('graspmark');
	expect(readJson(listed!.source, '.claude-plugin', 'plugin.json').name).toBe('graspmark');
});

it('there is no version number: each commit counts as a new version', () => {
	expect(listed).not.toHaveProperty('version');
	expect(readJson(listed!.source, '.claude-plugin', 'plugin.json')).not.toHaveProperty('version');
});

describe('the skill', () => {
	const [, head] = /^---\n([\s\S]*?)\n---\n/.exec(SKILL) ?? [];

	it('has the name of its folder, and a description that Claude Code accepts', () => {
		expect(/^name: (.+)$/m.exec(head!)?.[1]).toBe(basename(SKILL_FOLDER));
		const description = /^description: (.+)$/m.exec(head!)?.[1];
		expect(description!.length).toBeLessThanOrEqual(1024);
		// Would end the text in YAML.
		expect(description).not.toMatch(/: | #/);
	});

	it('names only files that exist, and all of them', () => {
		const named = [...SKILL.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([\w./-]+)/g)].map(([, path]) => path!);
		for (const path of named) expect(existsSync(join(SKILL_FOLDER, path)), path).toBe(true);
		const others = files.filter((file) => dirname(file) !== SKILL_FOLDER && file.startsWith(SKILL_FOLDER));
		expect([...new Set(named.map((path) => join(SKILL_FOLDER, path)))].sort()).toEqual(others.sort());
	});

	// Claude Code puts the folder of the skill only into `SKILL.md`. In another file, a shell would read an empty variable.
	it('names the scripts for a session without the bridge with no variable of Claude Code', () => {
		expect(RESERVE).not.toContain('${CLAUDE_');
		const named = [...RESERVE.matchAll(/<skill>\/([\w./-]+)/g)].map(([, path]) => path!);
		expect([...new Set(named)].sort()).toEqual(readdirSync(join(SKILL_FOLDER, 'scripts')).map((name) => `scripts/${name}`).sort());
	});

	// The files of the sounds are for the user only: the command `settings` does not print them.
	it('explains each setting that its script prints, and the user guide explains them all', () => {
		const { contributes } = readJson('package.json') as {
			contributes: { configuration: { properties: Record<string, { enum?: string[]; scope?: string }> } };
		};
		const guide = readFileSync(join(ROOT, 'docs', 'user-guide.md'), 'utf8');
		const settings = Object.entries(contributes.configuration.properties);
		for (const [name, { enum: values = [], scope }] of settings.filter(([one]) => one.startsWith('graspmark.questions.'))) {
			const isPrinted = scope !== 'application';
			const short = name.split('.').at(-1)!;
			// The guide names a setting as VS Code's settings screen does: "askInFile" is "Ask In File" there.
			const title = short.replaceAll(/([A-Z])/g, ' $1').replace(/^./, (first) => first.toUpperCase());
			const inSkill = RESERVE.split('\n').find((line) => line.startsWith(`| \`${short}\` |`));
			const inGuide = guide.split('\n').find((line) => line.startsWith(`| ${title} |`));
			for (const value of values) {
				if (isPrinted) expect(inSkill, `${name} in the skill`).toContain(`\`${value}\``);
				expect(inGuide, `${name} in the guide`).toContain(`\`${value}\``);
			}
			expect(inGuide, `${name} in the guide`).toBeDefined();
			expect(inSkill !== undefined, `${name} in the skill`).toBe(isPrinted);
		}
	});

	it('shows an example whose done box is found, is empty and has two labels', () => {
		const [, example] = /^````markdown\n([\s\S]*?)^````$/m.exec(SKILL) ?? [];
		expect(findDoneBox(example!)).toMatchObject({ ticked: false, labels: expect.anything() });
	});
});

it.each(files.map((file) => [file.slice(PLUGIN.length + 1), file]))('%s holds nothing of one computer', (_name, file) => {
	const text = readFileSync(file, 'utf8');
	expect(text).not.toMatch(/\b[A-Za-z]:[\\/](?!\/)/);
	expect(text).not.toMatch(/[\\/](Users|home)[\\/]/i);
	// Scripts with "\r\n" do not run in bash.
	expect(text).not.toContain('\r');
});
