/** Builds the program of the bridge as one file that needs no `node_modules`, and its licence file. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildSync } from 'esbuild';
import { writeBridgeLicences } from './licences.ts';
import { packageVersion, readMarkerNames } from './packageVersion.ts';

/** From the main folder. */
export const BRIDGE_FILE = 'dist/bridge.js';

export interface BundledBridge {
	text: string;
	/** The files that are in it, from the main folder. */
	files: string[];
}

export function bundleBridge(root: string, version: string): BundledBridge {
	const { outputFiles, metafile } = buildSync({
		absWorkingDir: root,
		entryPoints: ['src/bridge/main.ts'],
		outfile: BRIDGE_FILE,
		write: false,
		metafile: true,
		bundle: true,
		platform: 'node',
		// The user's own Node.js runs it, and that can be older than ours. The MCP SDK asks for 18.
		target: 'node18',
		minify: true,
		// They stand in the licence file.
		legalComments: 'none',
		// Graspmark copies the file into the user's home folder, and reads there which version the copy has.
		banner: { js: `// Graspmark bridge ${version}` },
		define: { BRIDGE_VERSION: JSON.stringify(version) },
		logLevel: 'warning',
	});
	const { inputs } = metafile.outputs[BRIDGE_FILE]!;
	const files = Object.entries(inputs).filter(([, { bytesInOutput }]) => bytesInOutput > 0);
	return { text: outputFiles[0]!.text, files: files.map(([file]) => file) };
}

/** It takes less than a second, so nothing looks whether the last build is still good. */
export function buildBridge(root: string): void {
	const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
	const { text, files } = bundleBridge(root, packageVersion(manifest.version, readMarkerNames(join(root, '.version'))));
	// First, because it stops when the text of a library is missing.
	writeBridgeLicences(root, files);
	mkdirSync(dirname(join(root, BRIDGE_FILE)), { recursive: true });
	writeFileSync(join(root, BRIDGE_FILE), text);
}
