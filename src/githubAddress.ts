/** The address of a pull request on github.com, from the settings of Git. Knows no disk, and asks nobody on the network. */

/** All that Graspmark keeps of the settings: the address in them can hold a password. */
export interface Repository {
	owner: string;
	name: string;
}

/** A name or a password before the `@` belongs to no group, so it gets lost here. */
const FORMS = [
	/^https:\/\/(?:[^/@\s]*@)?github\.com\/([^/]+)\/([^/]+?)\/?$/i,
	/^git@github\.com:([^/]+)\/([^/]+?)\/?$/i,
	/^ssh:\/\/git@github\.com\/([^/]+)\/([^/]+?)\/?$/i,
];

/** Such a name changes nothing in an address. */
const isHarmless = (name: string) => /^[\w.-]+$/.test(name) && name !== '.' && name !== '..';

/** The first `url` of `remote "origin"`, as Git reads it: names of sections and entries have no large and small letters. */
function addressOfOrigin(config: string): string | undefined {
	let isOrigin = false;
	for (const line of config.split(/\r?\n/)) {
		const section = /^\s*\[\s*([^\]]*?)\s*\]/.exec(line)?.[1];
		if (section !== undefined) isOrigin = /^remote\s+"origin"$/i.test(section) && section.endsWith('"origin"');
		const entry = line.replace(/^\s*\[[^\]]*\]/, '');
		const value = isOrigin ? /^\s*url\s*=\s*(.*?)\s*$/i.exec(entry)?.[1] : undefined;
		if (value !== undefined) return value.replace(/^"([^"]*)"$/, '$1');
	}
	return undefined;
}

/** Nothing for any other host, and for an address of another form. */
export function repositoryIn(config: string): Repository | undefined {
	const address = addressOfOrigin(config);
	if (address === undefined) return undefined;
	const [, owner, whole] = FORMS.map((form) => form.exec(address)).find((found) => found) ?? [];
	const name = whole?.replace(/\.git$/i, '');
	return owner && name && isHarmless(owner) && isHarmless(name) ? { owner, name } : undefined;
}

export function pullRequestAddress({ owner, name }: Repository, pr: number): string | undefined {
	return Number.isSafeInteger(pr) && pr > 0 ? `https://github.com/${owner}/${name}/pull/${pr}` : undefined;
}
