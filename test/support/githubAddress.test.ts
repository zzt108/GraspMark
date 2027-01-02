/** The address of a pull request from the settings of Git (Work.PullRequestLinked). */
import { describe, expect, it } from 'vitest';
import { pullRequestAddress, repositoryIn } from '../../src/githubAddress.ts';

const config = (url: string) => `[core]\n\tbare = false\n[remote "upstream"]\n\turl = https://github.com/other/one.git\n[remote "origin"]\n\turl = ${url}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n`;
const linkFor = (text: string, pr = 7) => {
	const repository = repositoryIn(text);
	return repository && pullRequestAddress(repository, pr);
};
const LINK = 'https://github.com/a/b/pull/7';

describe('the address of a pull request', () => {
	it.each([
		'https://github.com/a/b.git',
		'https://github.com/a/b',
		'https://github.com/a/b/',
		'https://GitHub.com/a/b.git',
		'git@github.com:a/b.git',
		'ssh://git@github.com/a/b',
		'ssh://git@github.com/a/b.git',
		'https://me:secret@github.com/a/b',
		'https://secret@github.com/a/b.git',
		'"https://github.com/a/b.git"',
	])('comes from %s', (url) => {
		expect(linkFor(config(url))).toBe(LINK);
		expect(repositoryIn(config(url))).toEqual({ owner: 'a', name: 'b' });
	});

	it('keeps every harmless sign of the names', () => {
		expect(linkFor(config('https://github.com/a-b_1/c.d_e-2.git'), 12)).toBe('https://github.com/a-b_1/c.d_e-2/pull/12');
	});

	it.each([
		'https://gitlab.com/a/b.git',
		'https://github.com.example.org/a/b',
		'https://github.com@example.org/a/b',
		'https://example.org/x@github.com/a/b',
		'https://example.org/github.com/a/b',
		'git@example.org:a/b.git',
		'http://github.com/a/b',
		'https://github.com/a/b/../../x',
		'https://github.com/../b',
		'https://github.com/a/..',
		'https://github.com/a/..git',
		'https://github.com/a/.git',
		'https://github.com/a/b?x=1',
		'https://github.com/a/b#x',
		'https://github.com/a/b%2f',
		'https://github.com/a b/c',
		'https://github.com/a',
		'C:\\Git\\b',
		'',
	])('is missing for %s', (url) => {
		expect(linkFor(config(url))).toBeUndefined();
	});

	it('comes only from the entry `url` of the remote "origin"', () => {
		const other = '[remote "upstream"]\n\turl = https://github.com/a/b\n';
		expect(linkFor(other)).toBeUndefined();
		expect(linkFor(`[remote "origin"]\n\tpushurl = https://github.com/a/b\n${other}`)).toBeUndefined();
		expect(linkFor(`[remote "ORIGIN"]\n\turl = https://github.com/a/b\n`)).toBeUndefined();
		expect(linkFor('[remote "origin"]\n#\turl = https://github.com/x/y\n\tURL=https://github.com/a/b\r\n')).toBe(LINK);
		expect(linkFor('')).toBeUndefined();
	});

	it.each([0, -1, 1.5, NaN, 1e21])('is missing for the number %s', (pr) => {
		expect(linkFor(config('https://github.com/a/b'), pr)).toBeUndefined();
	});
});
