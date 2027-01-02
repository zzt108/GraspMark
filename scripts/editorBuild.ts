/** Builds the editor of the formatted view, the page of the Work Dashboard, the files for diagrams, the grammars and the licence file, and tells whether that build is up to date. */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build, type Plugin } from 'esbuild';
import { CODE_FOLDER, codeGrammars, type CodeLanguage, leftOutWords, writeCodeGrammars } from './codeGrammars.ts';
import { LICENCE_FILE, writeLicences } from './licences.ts';

export interface EditorBuildOptions {
	/** The folder with `package.json`, `src/editor/`, `scripts/` and `node_modules/`. */
	root: string;
	/** Writes the files of `OUTPUTS` and the grammars in `root`; by default with esbuild. */
	bundle?: (root: string) => Promise<void>;
}

const OUTPUTS = [
	'dist/editor.js',
	'dist/editor.css',
	'dist/dashboard.js',
	'dist/dashboard.css',
	LICENCE_FILE,
	'dist/diagramEngine.js',
	'dist/diagramEmoji.js',
	'dist/diagramEngine.LICENSE.txt',
];
const STAMP = 'dist/editor.stamp';

/**
 * Two repairs of `@codemirror/view`, each as the code there and the code instead of it. The build stops when the
 * code is not there any more: then check whether the new version still needs the repair.
 */
const REPAIRS = [
	// Its `isAtDocEnd` never leaves a drawn block that follows a line, so what is typed in the line above a drawn
	// table is lost.
	['(widgets || (widgets = [])).push(tile);', '(widgets || (widgets = [])).push(tile); cur = next;'],
	// A drawn block that stands between two lines has the line end behind it, which `readRange` forgets. So a
	// letter typed at the end of the line above the block joins the two lines.
	[
		'                else if (isText(cur)) {\n                    this.readTextNode(cur);',
		'                if (fromTile != null) { if (tile.breakAfter && !this.isAtDocEnd(cur)) this.lineBreak(); }\n' +
			'                else if (isText(cur)) {\n                    this.readTextNode(cur);',
	],
] as const;

const repairedView: Plugin = {
	name: 'repaired-view',
	setup(bundler) {
		bundler.onLoad({ filter: /@codemirror[\\/]view[\\/]dist[\\/]index\.js$/ }, ({ path }) => {
			let contents = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
			for (const [broken, repaired] of REPAIRS) {
				if (contents.split(broken).length !== 2) throw new Error(`A repair of @codemirror/view finds no place in ${path}.`);
				contents = contents.replace(broken, repaired);
			}
			return { contents, loader: 'js' };
		});
	},
};

/**
 * The engine that draws PlantUML, with its themes and icons, as a script that sets `diagramEngine`.
 * Without `viz-global.js`, the engine uses its own layout.
 */
async function bundleDiagramEngine(root: string): Promise<void> {
	await build({
		stdin: {
			contents: `
				import '@plantuml/core/themes.js';
				import '@plantuml/core/openiconic.js';
				export { renderToString } from '@plantuml/core';
			`,
			resolveDir: root,
		},
		outfile: join(root, 'dist/diagramEngine.js'),
		bundle: true,
		format: 'iife',
		globalName: 'diagramEngine',
		// Published minified; new names could break it, because it uses the names of its classes.
		minifyWhitespace: true,
		charset: 'utf8',
		legalComments: 'none',
		logLevel: 'warning',
	});
	const library = join(root, 'node_modules/@plantuml/core');
	// A script of its own: only a few diagrams need it.
	copyFileSync(join(library, 'emoji.js'), join(root, 'dist/diagramEmoji.js'));
	copyFileSync(join(library, 'LICENSE'), join(root, 'dist/diagramEngine.LICENSE.txt'));
}

/** What the package has and what it leaves out, for `import { languages, leftOut } from 'graspmark:code-languages'` in the editor. */
const languageList = (languages: CodeLanguage[]): Plugin => ({
	name: 'code-languages',
	setup(bundler) {
		bundler.onResolve({ filter: /^graspmark:code-languages$/ }, ({ path }) => ({ path, namespace: 'code-languages' }));
		bundler.onLoad({ filter: /.*/, namespace: 'code-languages' }, () => ({
			contents: JSON.stringify({ languages, leftOut: leftOutWords() }),
			loader: 'json',
		}));
	},
});

/** The files that webpack puts into `dist/extension.js`, for the licence file. */
async function hostFiles(root: string): Promise<string[]> {
	const { metafile } = await build({
		absWorkingDir: root,
		entryPoints: ['src/extension.ts'],
		outfile: 'dist/extension.js',
		write: false,
		metafile: true,
		bundle: true,
		platform: 'node',
		// As webpack does.
		mainFields: ['module', 'main'],
		external: ['vscode'],
		logLevel: 'warning',
	});
	return Object.keys(metafile.inputs);
}

/** It uses no library, so the licence file has nothing about it. */
async function bundleDashboard(root: string): Promise<void> {
	await build({
		absWorkingDir: root,
		entryPoints: ['src/dashboard/page.js'],
		outfile: 'dist/dashboard.js',
		bundle: true,
		minify: true,
		logLevel: 'warning',
	});
}

async function bundleWithEsbuild(root: string): Promise<void> {
	const grammars = codeGrammars(root);
	const languages = writeCodeGrammars(root, grammars);
	// The style sheet is written next to the script, in the order of the imports.
	const { metafile } = await build({
		absWorkingDir: root,
		entryPoints: ['src/editor/editor.js'],
		outfile: 'dist/editor.js',
		metafile: true,
		bundle: true,
		minify: true,
		sourcemap: false,
		legalComments: 'eof',
		logLevel: 'warning',
		plugins: [repairedView, languageList(languages)],
	});
	const files = Object.entries(metafile.outputs['dist/editor.js']!.inputs).filter(([, { bytesInOutput }]) => bytesInOutput > 0);
	writeLicences(root, [...files.map(([file]) => file), ...(await hostFiles(root))], grammars);
	await bundleDashboard(root);
	await bundleDiagramEngine(root);
}

/** The content with LF line ends; a file that is not there counts as empty. */
function readInput(file: string): string {
	return existsSync(file) ? readFileSync(file, 'utf8').replaceAll('\r\n', '\n') : '';
}

function hashInputs(root: string): string {
	const sources = ['src/editor', 'src/dashboard', 'scripts/licences']
		.flatMap((folder) => readdirSync(join(root, folder), { recursive: true, withFileTypes: true }))
		.filter((entry) => entry.isFile())
		.map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
		.sort();
	const inputs = [
		...sources,
		// What the editor takes from the host's folder.
		'src/doneBox.ts',
		'src/guidedSteps.ts',
		'src/outsideChange.ts',
		'src/textChange.ts',
		'src/headings.ts',
		'src/shownAddress.ts',
		'src/script.ts',
		'src/stateLine.ts',
		'src/diagramResult.ts',
		'scripts/buildEditor.ts',
		'scripts/codeGrammars.ts',
		'scripts/licences.ts',
		'scripts/editorBuild.ts',
		'package-lock.json',
		'node_modules/.package-lock.json',
	];
	const hash = createHash('sha256');
	for (const input of inputs) hash.update(`${input}\0${readInput(join(root, input))}\0`);
	return hash.digest('hex');
}

/** Stops when `npm ci` was not run after the version in `package.json` changed. */
function checkInstalledLibraries(root: string): void {
	const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
		devDependencies: Record<string, string>;
	};
	const libraries = Object.entries(manifest.devDependencies).filter(([name]) => /^@(codemirror|lezer|plantuml|shikijs)\/|^tm-grammars$/.test(name));
	for (const [name, wanted] of libraries) {
		const installedManifest = readInput(join(root, 'node_modules', name, 'package.json'));
		const installed = installedManifest
			? (JSON.parse(installedManifest) as { version: string }).version
			: 'none';
		if (installed !== wanted) {
			throw new Error(`package.json asks for ${name} ${wanted}, but installed is ${installed}. Run "npm ci".`);
		}
	}
}

/** What the last build wrote about itself: its inputs, and the names of its grammars, so that a missing one is noticed. */
function stampOf(root: string, inputs: string): string {
	const folder = join(root, CODE_FOLDER);
	return [inputs, ...(existsSync(folder) ? readdirSync(folder).sort() : [])].join('\n');
}

export function editorIsCurrent({ root }: EditorBuildOptions): boolean {
	return (
		[...OUTPUTS, STAMP].every((file) => existsSync(join(root, file))) &&
		readInput(join(root, STAMP)) === stampOf(root, hashInputs(root))
	);
}

export async function buildEditor({ root, bundle = bundleWithEsbuild }: EditorBuildOptions): Promise<void> {
	checkInstalledLibraries(root);
	// Taken before the build, so that a source changed during it is built the next time.
	const inputs = hashInputs(root);
	// Deleted first and written last: an interrupted build never counts as current.
	rmSync(join(root, STAMP), { force: true });
	await bundle(root);
	mkdirSync(join(root, 'dist'), { recursive: true });
	writeFileSync(join(root, STAMP), stampOf(root, inputs));
}

/** Returns whether it built. */
export async function buildEditorIfOutdated(options: EditorBuildOptions): Promise<boolean> {
	if (editorIsCurrent(options)) return false;
	await buildEditor(options);
	return true;
}
