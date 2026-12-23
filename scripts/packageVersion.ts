import { readdirSync } from 'node:fs';

/** The names in the marker folder, a subfolder as `name/`. No folder means no markers. */
export function readMarkerNames(folder: string): string[] {
	try {
		return readdirSync(folder, { withFileTypes: true }).map((entry) =>
			entry.isDirectory() ? `${entry.name}/` : entry.name,
		);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
		throw error;
	}
}

/**
 * The version of the package: the first two numbers of `baseVersion`, then the highest `<N>` of
 * the `pr-<N>` markers. Without markers it is `baseVersion` itself.
 */
export function packageVersion(baseVersion: string, markerNames: string[]): string {
	const base = /^(\d+\.\d+)\.\d+$/.exec(baseVersion);
	if (!base) {
		throw new Error(`The version in package.json must be three numbers, but it is "${baseVersion}".`);
	}
	// Strict on purpose: a skipped typing error would give the package an old version unnoticed.
	const wrong = markerNames.filter((name) => !/^pr-[1-9]\d*$/.test(name));
	if (wrong.length > 0) {
		const names = wrong.map((name) => `"${name}"`).join(', ');
		throw new Error(`Only empty files named pr-<number> belong in .version, but it has ${names}.`);
	}
	if (markerNames.length === 0) return baseVersion;
	const numbers = markerNames.map((name) => Number(name.slice('pr-'.length)));
	return `${base[1]}.${Math.max(...numbers)}`;
}
