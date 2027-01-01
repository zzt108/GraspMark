/**
 * The copy of the bridge in the user's home folder. Claude Code gets its path once, and the folder of the extension has
 * another name after each update. Knows no VS Code.
 */
import { randomUUID } from 'crypto';
import { promises } from 'fs';
import { dirname, join } from 'path';
import { ifThere, withPatience } from './bridge/outside';

const BRIDGE = 'bridge.js';
const LICENCES = 'bridge.LICENSE.txt';

/** Node.js looks for the nearest file of this name. One in the home folder could say "module", and then the copy would not run. */
const PACKAGE = { name: 'package.json', text: '{ "type": "commonjs" }\n' };

type Version = [number, number, number];

/** `scripts/bridgeBuild.ts` writes this line. */
function versionOf(text: string | undefined): Version | undefined {
	const numbers = /^\/\/ Graspmark bridge (\d+)\.(\d+)\.(\d+)\r?\n/.exec(text ?? '')?.slice(1);
	return numbers && (numbers.map(Number) as Version);
}

function isNewer(one: Version | undefined, other: Version | undefined): boolean {
	if (!one || !other) return false;
	const at = one.findIndex((number, place) => number !== other[place]);
	return at >= 0 && one[at]! > other[at]!;
}

/**
 * Writes the text under a name of its own and then renames the file, so nobody finds a half one. The last look at
 * `isWanted` comes just before the renaming, because another window can have been faster.
 */
async function replaceWhole(path: string, text: string, isWanted: () => Promise<boolean>): Promise<void> {
	const temporary = join(dirname(path), `new-${randomUUID()}`);
	try {
		await promises.writeFile(temporary, text, { flag: 'wx' });
		await withPatience(async () => {
			if (await isWanted()) await promises.rename(temporary, path);
		});
	} finally {
		// After the renaming there is none.
		await promises.unlink(temporary).catch(() => undefined);
	}
}

/**
 * Copies the bridge if the copy has other content and is not newer, and gives the path of the copy. `packageFolder` has
 * the bridge of this Graspmark, and `bridgeFolder` is `~/.graspmark`.
 */
export async function keepBridgeCopy(packageFolder: string, bridgeFolder: string): Promise<string> {
	const folder = join(bridgeFolder, 'bridge');
	const path = join(folder, BRIDGE);
	const [own, licences] = await Promise.all([BRIDGE, LICENCES].map((name) => promises.readFile(join(packageFolder, name), 'utf8')));
	const isWanted = async () => {
		const there = await ifThere(promises.readFile(path, 'utf8'));
		return there !== own && !isNewer(versionOf(there), versionOf(own));
	};
	if (!(await withPatience(isWanted))) return path;
	await promises.mkdir(folder, { recursive: true, mode: 0o700 });
	// Before the bridge: when that is there, it has all that it needs.
	await replaceWhole(join(folder, PACKAGE.name), PACKAGE.text, isWanted);
	await replaceWhole(join(folder, LICENCES), licences!, isWanted);
	await replaceWhole(path, own!, isWanted);
	return path;
}
