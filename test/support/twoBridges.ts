/** Two real processes of the bridge that ask for a question file at the same moment. */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { build } from 'esbuild';
import type { BridgeOnDisk } from './bridgeOnDisk';
import { ROOT } from './paths';

/** One moment proves little, so they meet several times, each time in another project. */
const MEETINGS = 8;

/** Waits for a line with the projects of a meeting, and asks. The answer is one line. */
const PROGRAM = `
import { createInterface } from 'readline';
import { place } from './src/bridge/place';
const [, , work, home] = process.argv;
const outside = { environment: process.env, home, now: Date.now };
createInterface({ input: process.stdin }).on('line', async (folder) => {
	const placed = await place({ folder, work, isNew: true, headingPattern: '{work}, round {n}' }, outside);
	console.log(placed.file);
});
console.log('ready');
`;

function startBridge(program: string, work: string, disk: BridgeOnDisk) {
	const { environment, home } = disk.outside;
	const child = spawn(process.execPath, [program, work, home], {
		env: environment,
		stdio: ['pipe', 'pipe', 'inherit'],
		windowsHide: true,
	});
	const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
	return {
		ask: (folder: string) => child.stdin.write(`${folder}\n`),
		answer: async () => (await lines.next()).value as string,
		stop: () => child.stdin.end(),
	};
}

/** Gives the numbers of the two files for each project. */
export async function placeAtOnce(disk: BridgeOnDisk): Promise<number[][]> {
	const program = join(disk.outside.home, 'bridge.cjs');
	await build({
		stdin: { contents: PROGRAM, resolveDir: ROOT, loader: 'ts' },
		outfile: program,
		bundle: true,
		platform: 'node',
		logLevel: 'error',
	});
	const bridges = ['Guided tests', 'Icons'].map((work) => startBridge(program, work, disk));
	try {
		await Promise.all(bridges.map(({ answer }) => answer()));
		const numbers: number[][] = [];
		for (let meeting = 1; meeting <= MEETINGS; meeting++) {
			const folder = disk.path(`meeting ${meeting}`);
			disk.write(`meeting ${meeting}/readme.md`, '');
			for (const { ask } of bridges) ask(folder);
			const files = await Promise.all(bridges.map(({ answer }) => answer()));
			numbers.push(files.map((file) => Number(/-dialogue-(\d+)\.md$/.exec(file)?.[1] ?? 1)));
		}
		return numbers;
	} finally {
		for (const { stop } of bridges) stop();
	}
}
