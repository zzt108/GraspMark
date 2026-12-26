import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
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

	it('names only scripts that exist, and all of them', () => {
		const named = [...SKILL.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([\w./-]+)/g)].map(([, path]) => path!);
		for (const path of named) expect(existsSync(join(SKILL_FOLDER, path)), path).toBe(true);
		expect([...new Set(named.map((path) => basename(path)))].sort()).toEqual(
			readdirSync(join(SKILL_FOLDER, 'scripts')).sort(),
		);
	});

	it('shows an example whose done box is found and empty', () => {
		const [, example] = /^````markdown\n([\s\S]*?)^````$/m.exec(SKILL) ?? [];
		expect(findDoneBox(example!)).toMatchObject({ ticked: false });
	});
});

it.each(files.map((file) => [file.slice(PLUGIN.length + 1), file]))('%s holds nothing of one computer', (_name, file) => {
	const text = readFileSync(file, 'utf8');
	expect(text).not.toMatch(/\b[A-Za-z]:[\\/](?!\/)/);
	expect(text).not.toMatch(/[\\/](Users|home)[\\/]/i);
	// Scripts with "\r\n" do not run in bash.
	expect(text).not.toContain('\r');
});
