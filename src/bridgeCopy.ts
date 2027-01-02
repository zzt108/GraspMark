/**
 * The copy of the bridge in the user's home folder. Claude Code gets its path once, and the folder of the extension has
 * another name after each update. Knows no VS Code.
 */
import { promises } from 'fs';
import { join } from 'path';
import { ifThere, withPatience } from './bridge/outside';
import { isNewer, replaceWhole } from './wholeFile';

const BRIDGE = 'bridge.js';
/** What the bridge needs beside it: the engine with which it checks diagrams, and the licences. */
const BESIDE = ['diagramEngine.js', 'diagramEmoji.js', 'diagramEngine.LICENSE.txt', 'bridge.LICENSE.txt'];

/** Node.js looks for the nearest file of this name. One in the home folder could say "module", and then the copy would not run. */
const PACKAGE = { name: 'package.json', text: '{ "type": "commonjs" }\n' };

/** `scripts/bridgeBuild.ts` writes this line. */
const versionOf = (text: string | undefined) => /^\/\/ Graspmark bridge (\d+\.\d+\.\d+)\r?\n/.exec(text ?? '')?.[1];

const sizeOf = async (path: string) => (await ifThere(promises.stat(path)))?.size;

/**
 * Copies the bridge if the copy has other content and is not newer, and gives the path of the copy. A file beside a
 * current copy is copied again if it is missing or damaged. `packageFolder` has the bridge of this Graspmark, and
 * `bridgeFolder` is `~/.graspmark`.
 */
export async function keepBridgeCopy(packageFolder: string, bridgeFolder: string): Promise<string> {
	const folder = join(bridgeFolder, 'bridge');
	const path = join(folder, BRIDGE);
	const own = await promises.readFile(join(packageFolder, BRIDGE), 'utf8');
	const readCopy = () => withPatience(() => ifThere(promises.readFile(path, 'utf8')));
	const isNewerThere = (there: string | undefined) => isNewer(versionOf(there), versionOf(own));
	const there = await readCopy();
	if (isNewerThere(there)) return path;
	const isCurrent = there === own;
	/** The size is enough beside a current copy, and costs nothing at each start: the engine has 5.5 MB. */
	const isWhole = async (name: string) => isCurrent && (await sizeOf(join(folder, name))) === (await sizeOf(join(packageFolder, name)));
	await promises.mkdir(folder, { recursive: true, mode: 0o700 });
	// Before the bridge: when that is there, it has all that it needs.
	for (const name of BESIDE) {
		if (await isWhole(name)) continue;
		const text = await promises.readFile(join(packageFolder, name), 'utf8');
		await replaceWhole(join(folder, name), text, async () => !isNewerThere(await readCopy()));
	}
	if (isCurrent) return path;
	const isWanted = async () => {
		const now = await readCopy();
		return now !== own && !isNewerThere(now);
	};
	await replaceWhole(join(folder, PACKAGE.name), PACKAGE.text, isWanted);
	await replaceWhole(path, own, isWanted);
	return path;
}
