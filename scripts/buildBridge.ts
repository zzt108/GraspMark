/** Builds the bridge into `dist/`: `node scripts/buildBridge.ts`. */
import { fileURLToPath } from 'node:url';
import { buildBridge } from './bridgeBuild.ts';

try {
	buildBridge(fileURLToPath(new URL('../', import.meta.url)));
} catch (error) {
	console.error(`The bridge was not built. ${(error as Error).message}`);
	process.exitCode = 1;
}
