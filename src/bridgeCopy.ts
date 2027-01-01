/**
 * The copy of the bridge in the user's home folder. Claude Code gets its path once, and the folder of the extension has
 * another name after each update. Knows no VS Code.
 */
import { promises } from 'fs';
import { join } from 'path';
import { ifThere, withPatience } from './bridge/outside';
import { isNewer, replaceWhole } from './wholeFile';

const BRIDGE = 'bridge.js';
const LICENCES = 'bridge.LICENSE.txt';

/** Node.js looks for the nearest file of this name. One in the home folder could say "module", and then the copy would not run. */
const PACKAGE = { name: 'package.json', text: '{ "type": "commonjs" }\n' };

/** `scripts/bridgeBuild.ts` writes this line. */
const versionOf = (text: string | undefined) => /^\/\/ Graspmark bridge (\d+\.\d+\.\d+)\r?\n/.exec(text ?? '')?.[1];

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
