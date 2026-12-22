/**
 * Builds the extension and the probe, then starts the pinned VS Code once. The `rules` project uses
 * it as its global setup; `npm run probe` runs it alone.
 */
import { spawn, spawnSync } from 'node:child_process';
import {
	closeSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { downloadAndUnzipVSCode } from '@vscode/test-electron';
import type { RoundTripInputs } from '../probe/observations';
import { collectEditorTexts } from './editorTexts.ts';
import { OBSERVATIONS_PATH, OUT, ROOT } from './paths.ts';
import { isRecording, readEditorTexts, writeNewEditorTexts } from './records.ts';
import { contentBeforeWriteBack, openedFiles, sampleBytes } from './samples.ts';

const VSCODE_VERSION = '1.151.1';
const RUN_LIMIT_MS = 180000;
const SHOWN_OUTPUT_LENGTH = 6000;

const PROBE_OUT = join(OUT, 'probe');

/** Runs a Node tool of the root package; its output is shown only when it fails. */
function runRootTool(script: string, args: string[]): void {
	const result = spawnSync(process.execPath, [join(ROOT, 'node_modules', script), ...args], {
		cwd: ROOT,
		encoding: 'utf8',
	});
	if (result.status !== 0) {
		throw new Error(`${script} failed:\n${result.stdout}${result.stderr}`);
	}
}

function build(): void {
	// Old results must never pass for new ones.
	rmSync(OBSERVATIONS_PATH, { force: true });
	rmSync(PROBE_OUT, { recursive: true, force: true });
	runRootTool('webpack-cli/bin/cli.js', ['--mode', 'development']);
	runRootTool('typescript/bin/tsc', ['-p', join('test', 'probe', 'tsconfig.json')]);
	// `test/package.json` says "module", but VS Code loads the probe as CommonJS.
	mkdirSync(PROBE_OUT, { recursive: true });
	writeFileSync(join(PROBE_OUT, 'package.json'), '{ "type": "commonjs" }\n');
}

/**
 * Starts VS Code itself instead of calling `runTests`, which has no time limit and does not give
 * out the process to stop. Its output goes to a file and is shown only when it fails; a pipe could
 * be kept open by a process that VS Code leaves behind.
 */
function startVsCode(
	executable: string,
	args: string[],
	env: NodeJS.ProcessEnv,
	outputFile: string,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const output = openSync(outputFile, 'w');
		const child = spawn(executable, args, { env, stdio: ['ignore', output, output] });
		closeSync(output);
		const failure = (reason: string) =>
			new Error(
				`${reason} End of its output:\n${readFileSync(outputFile, 'utf8').slice(-SHOWN_OUTPUT_LENGTH)}`,
			);
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			// Only the process tree started here.
			spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
		}, RUN_LIMIT_MS);
		child.on('error', (error) => {
			clearTimeout(timer);
			reject(error);
		});
		child.on('exit', (code) => {
			clearTimeout(timer);
			if (timedOut) reject(failure(`VS Code did not finish within ${RUN_LIMIT_MS} ms.`));
			else if (code !== 0) reject(failure(`VS Code ended with exit code ${code}.`));
			else resolve();
		});
	});
}

/** What the probe posts to the host code for each sample: the editor's text from the browser half. */
function roundTripInputs(): RoundTripInputs {
	return Object.fromEntries(
		Object.entries(readEditorTexts()).map(([name, postedText]) => [
			name,
			{ contentBefore: contentBeforeWriteBack(name), postedText },
		]),
	);
}

export default async function runProbe(): Promise<void> {
	build();
	if (isRecording) {
		writeNewEditorTexts(await collectEditorTexts());
	}
	const executable = await downloadAndUnzipVSCode({
		version: VSCODE_VERSION,
		cachePath: join(ROOT, '.vscode-test'),
	});
	const temporary = mkdtempSync(join(tmpdir(), 'graspmark-probe-'));
	try {
		const work = join(temporary, 'work');
		mkdirSync(join(work, 'opened'), { recursive: true });
		for (const [name, { sample, lineEndings }] of Object.entries(openedFiles)) {
			writeFileSync(join(work, 'opened', name), sampleBytes(sample, lineEndings));
		}
		writeFileSync(join(work, 'round-trips.json'), JSON.stringify(roundTripInputs()));
		const env: NodeJS.ProcessEnv = {
			...process.env,
			GRASPMARK_OBSERVATIONS: OBSERVATIONS_PATH,
			GRASPMARK_WORK_FOLDER: work,
		};
		// Set when the tests are started from another Electron app.
		delete env.ELECTRON_RUN_AS_NODE;
		await startVsCode(
			executable,
			[
				work,
				'--no-sandbox',
				'--disable-gpu-sandbox',
				'--disable-updates',
				'--skip-welcome',
				'--skip-release-notes',
				'--no-cached-data',
				'--disable-workspace-trust',
				'--disable-extensions',
				`--user-data-dir=${join(temporary, 'user-data')}`,
				`--extensions-dir=${join(temporary, 'extensions')}`,
				`--extensionDevelopmentPath=${ROOT.replace(/[\\/]$/, '')}`,
				`--extensionTestsPath=${join(PROBE_OUT, 'test', 'probe', 'index.js')}`,
			],
			env,
			join(temporary, 'vscode-output.txt'),
		);
		if (!existsSync(OBSERVATIONS_PATH)) {
			throw new Error('The probe wrote no observations.');
		}
	} finally {
		try {
			rmSync(temporary, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
		} catch {
			// A file still held by VS Code stays in the temporary folder.
		}
	}
}

if (import.meta.main) {
	await runProbe();
	console.log(`Observations written to ${OBSERVATIONS_PATH}`);
}
