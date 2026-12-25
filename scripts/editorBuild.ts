/** Builds the editor of the formatted view, and tells whether that build is up to date. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build, type Plugin } from 'esbuild';

export interface EditorBuildOptions {
	/** The folder with `package.json`, `src/editor/`, `scripts/` and `node_modules/`. */
	root: string;
	/** Writes `dist/editor.js` and `dist/editor.css` of `root`; by default with esbuild. */
	bundle?: (root: string) => Promise<void>;
}

const OUTPUTS = ['dist/editor.js', 'dist/editor.css'];
const STAMP = 'dist/editor.stamp';

/**
 * A repair of `@codemirror/view`: its `isAtDocEnd` never leaves a drawn block that follows a line, so
 * what is typed in the line above a drawn table is lost. The build stops when the code is not there
 * any more: then check whether the new version still needs this.
 */
const repairedView: Plugin = {
	name: 'repaired-view',
	setup(bundler) {
		bundler.onLoad({ filter: /@codemirror[\\/]view[\\/]dist[\\/]index\.js$/ }, ({ path }) => {
			const source = readFileSync(path, 'utf8');
			const broken = '(widgets || (widgets = [])).push(tile);';
			if (source.split(broken).length !== 2) throw new Error(`The repair of @codemirror/view finds no place in ${path}.`);
			return { contents: source.replace(broken, `${broken} cur = next;`), loader: 'js' };
		});
	},
};

async function bundleWithEsbuild(root: string): Promise<void> {
	// The style sheet is written next to the script, in the order of the imports.
	await build({
		entryPoints: [join(root, 'src/editor/editor.js')],
		outfile: join(root, 'dist/editor.js'),
		bundle: true,
		minify: true,
		sourcemap: false,
		legalComments: 'eof',
		logLevel: 'warning',
		plugins: [repairedView],
	});
}

/** The content with LF line ends; a file that is not there counts as empty. */
function readInput(file: string): string {
	return existsSync(file) ? readFileSync(file, 'utf8').replaceAll('\r\n', '\n') : '';
}

function hashInputs(root: string): string {
	const sources = readdirSync(join(root, 'src/editor'), { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
		.sort();
	const inputs = [
		...sources,
		// What the editor takes from the host's folder.
		'src/doneBox.ts',
		'src/imageAddress.ts',
		'src/outsideChange.ts',
		'src/pageText.ts',
		'src/textChange.ts',
		'scripts/buildEditor.ts',
		'scripts/editorBuild.ts',
		'package-lock.json',
		'node_modules/.package-lock.json',
	];
	const hash = createHash('sha256');
	for (const input of inputs) hash.update(`${input}\0${readInput(join(root, input))}\0`);
	return hash.digest('hex');
}

/** Stops when `npm ci` was not run after the version in `package.json` changed. */
function checkInstalledEditor(root: string): void {
	const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
		devDependencies: Record<string, string>;
	};
	const editorPackages = Object.entries(manifest.devDependencies).filter(([name]) => /^@(codemirror|lezer)\//.test(name));
	for (const [name, wanted] of editorPackages) {
		const installedManifest = readInput(join(root, 'node_modules', name, 'package.json'));
		const installed = installedManifest
			? (JSON.parse(installedManifest) as { version: string }).version
			: 'none';
		if (installed !== wanted) {
			throw new Error(`package.json asks for ${name} ${wanted}, but installed is ${installed}. Run "npm ci".`);
		}
	}
}

export function editorIsCurrent({ root }: EditorBuildOptions): boolean {
	return (
		[...OUTPUTS, STAMP].every((file) => existsSync(join(root, file))) &&
		readInput(join(root, STAMP)) === hashInputs(root)
	);
}

export async function buildEditor({ root, bundle = bundleWithEsbuild }: EditorBuildOptions): Promise<void> {
	checkInstalledEditor(root);
	// Taken before the build, so that a source changed during it is built the next time.
	const stamp = hashInputs(root);
	// Deleted first and written last: an interrupted build never counts as current.
	rmSync(join(root, STAMP), { force: true });
	await bundle(root);
	mkdirSync(join(root, 'dist'), { recursive: true });
	writeFileSync(join(root, STAMP), stamp);
}

/** Returns whether it built. */
export async function buildEditorIfOutdated(options: EditorBuildOptions): Promise<boolean> {
	if (editorIsCurrent(options)) return false;
	await buildEditor(options);
	return true;
}
