import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { codeGrammars } from '../../../scripts/codeGrammars.ts';
import { buildEditor, buildEditorIfOutdated } from '../../../scripts/editorBuild.ts';
import { BRIDGE_LICENCE_FILE, LICENCE_FILE, writeBridgeLicences, writeLicences } from '../../../scripts/licences.ts';
import { packageVersion, readMarkerNames } from '../../../scripts/packageVersion.ts';
import { registerAllScenarios } from '../../support/allScenarios';
import type { PackageVersions } from '../../support/buildPackage';
import {
	MARKERS_FOLDER,
	PACKAGE_BRIDGE_LICENCES_PATH,
	PACKAGE_FILES_PATH,
	PACKAGE_LICENCES_PATH,
	PACKAGE_VERSIONS_PATH,
	ROOT,
	ROOT_PACKAGE_JSON,
} from '../../support/paths';

const feature = await loadFeature('features/Package.feature');

let files: string[];
let versions: PackageVersions;
let folder: string | undefined;
let baseVersion: string;
let version: string | undefined;
let error: string | undefined;

/** Creates `.version` in a new temporary folder and returns its path. */
function createMarkers(entries: string): string {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-version-'));
	const markers = join(folder, '.version');
	if (entries === 'no folder') return markers;
	if (entries === 'a file') {
		writeFileSync(markers, '');
		return markers;
	}
	mkdirSync(markers);
	if (entries === 'empty folder') return markers;
	for (const entry of entries.split(', ')) {
		if (entry.endsWith('/')) mkdirSync(join(markers, entry));
		else writeFileSync(join(markers, entry), '');
	}
	return markers;
}

let builds: number;

function write(file: string, content: string): void {
	mkdirSync(dirname(join(folder!, file)), { recursive: true });
	writeFileSync(join(folder!, file), content);
}

/** Stands in for esbuild. */
async function bundle(): Promise<void> {
	builds++;
	write('dist/editor.js', '');
	write('dist/editor.css', '');
	write('dist/dashboard.js', '');
	write('dist/dashboard.css', '');
	write('dist/diagramEngine.js', '');
	write('dist/diagramEmoji.js', '');
	write('dist/diagramEngine.LICENSE.txt', '');
	write('dist/editor.LICENSE.txt', '');
	write('dist/code/json.js', '');
	write('dist/code/yaml.js', '');
}

/** A project with what the editor build reads, in a new temporary folder, and its first build. */
async function createBuiltEditor(): Promise<void> {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-editor-'));
	const libraries = ['@codemirror/view', '@plantuml/core', 'tm-grammars'];
	write('package.json', JSON.stringify({ devDependencies: Object.fromEntries(libraries.map((name) => [name, '1.2.3'])) }));
	for (const name of libraries) write(`node_modules/${name}/package.json`, JSON.stringify({ version: '1.2.3' }));
	for (const file of [
		'package-lock.json',
		'node_modules/.package-lock.json',
		'src/editor/editor.js',
		'src/dashboard/page.js',
		'src/outsideChange.ts',
		'src/textChange.ts',
		'src/headings.ts',
		'src/shownAddress.ts',
		'scripts/licences/toml.txt',
		'scripts/buildEditor.ts',
		'scripts/editorBuild.ts',
	]) {
		write(file, 'first\n');
	}
	await buildEditor({ root: folder, bundle });
}

async function change(what: string): Promise<void> {
	const add = (file: string) => appendFileSync(join(folder!, file), 'second\n');
	switch (what) {
		case 'no editor file':
			rmSync(join(folder!, 'dist/editor.js'));
			rmSync(join(folder!, 'dist/editor.css'));
			break;
		case 'no script of the Work Dashboard':
			rmSync(join(folder!, 'dist/dashboard.js'));
			break;
		case 'no style file of the Work Dashboard':
			rmSync(join(folder!, 'dist/dashboard.css'));
			break;
		case 'no diagram engine file':
			rmSync(join(folder!, 'dist/diagramEngine.js'));
			break;
		case 'no diagram emoji file':
			rmSync(join(folder!, 'dist/diagramEmoji.js'));
			break;
		case 'no grammar':
			rmSync(join(folder!, 'dist/code/json.js'));
			break;
		case 'no licence file':
			rmSync(join(folder!, 'dist/editor.LICENSE.txt'));
			break;
		case 'a file in scripts/licences/ changed':
			add('scripts/licences/toml.txt');
			break;
		case 'a source file changed':
			add('src/editor/editor.js');
			break;
		case 'src/dashboard/page.js changed':
		case 'src/outsideChange.ts changed':
		case 'src/textChange.ts changed':
		case 'src/headings.ts changed':
		case 'src/shownAddress.ts changed':
		case 'src/script.ts changed':
		case 'src/guidedSteps.ts changed':
		case 'src/stateLine.ts changed':
		case 'src/diagramResult.ts changed':
		case 'package-lock.json changed':
		case 'node_modules/.package-lock.json changed':
			add(what.replace(' changed', ''));
			break;
		case 'the last build was interrupted': {
			const interrupted = async () => {
				await bundle();
				throw new Error('interrupted');
			};
			await expect(buildEditor({ root: folder!, bundle: interrupted })).rejects.toThrow('interrupted');
			break;
		}
		case 'another version of an editor library is installed':
			write('node_modules/@codemirror/view/package.json', JSON.stringify({ version: '1.2.4' }));
			add('node_modules/.package-lock.json');
			break;
		case 'another version of @plantuml/core is installed':
			write('node_modules/@plantuml/core/package.json', JSON.stringify({ version: '1.2.4' }));
			add('node_modules/.package-lock.json');
			break;
		case 'another version of tm-grammars is installed':
			write('node_modules/tm-grammars/package.json', JSON.stringify({ version: '1.2.4' }));
			add('node_modules/.package-lock.json');
			break;
		case 'nothing changed':
			break;
		default:
			throw new Error(`Unknown change "${what}"`);
	}
}

const PAGE_SCRIPT = 'src/markdownEditorInitScript.js';

/** What the check reads, in a new temporary folder; the script posts `message` when it is ready. */
function copyPageScript(message: string): void {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-page-'));
	mkdirSync(join(folder, 'src/editor'), { recursive: true });
	cpSync(join(ROOT, 'src/dashboard'), join(folder, 'src/dashboard'), { recursive: true });
	for (const file of ['tsconfig.page.json', 'src/pageGlobals.d.ts', 'src/messages.ts', 'src/script.ts', 'src/dashboardMessages.ts', 'src/editor/imageAddress.ts', 'src/editor/contrast.js', 'src/editor/platform.js', 'src/editor/wheel.js']) {
		copyFileSync(join(ROOT, file), join(folder, file));
	}
	const parts = readFileSync(join(ROOT, PAGE_SCRIPT), 'utf8').split("type: 'initialized'");
	expect(parts, 'places where the script reports that it is ready').toHaveLength(2);
	write(PAGE_SCRIPT, parts.join(`type: '${message}'`));
}

/** The parts that a licence file of the package names, each with its text. */
function packagedLicences(file = PACKAGE_LICENCES_PATH): Map<string, string> {
	const [, ...entries] = readFileSync(file, 'utf8').split(/^={100}\n/m);
	return new Map(
		entries.flatMap((entry) => {
			const end = entry.indexOf('\n\n');
			return entry.slice(0, end).split('\n').map((part): [string, string] => [part, entry.slice(end).trim()]);
		}),
	);
}

/** An own word of every licence text, so that an address or a name alone does not count as one. */
const TERMS = /\b(permi(ssion|tted)|licen[cs]e[ds]?|public domain)\b/i;

/** What the licence file is made from, in a new temporary folder. */
function createLicences(library: string, grammar: string): void {
	folder = mkdtempSync(join(tmpdir(), 'graspmark-licences-'));
	for (const name of [library, 'tm-grammars']) {
		write(`node_modules/${name}/package.json`, JSON.stringify({ name, version: '1.2.3' }));
		write(`node_modules/${name}/LICENSE`, `Terms of ${name}\n`);
	}
	write('node_modules/tm-grammars/NOTICE', `Notices\n\n=====\nFiles:   ${grammar}.json\nSPDX:    MIT\n-----\nTerms of ${grammar}\n`);
}

describeFeature(feature, ({ Rule, defineSteps, AfterEachScenario }) => {
	let markers: string;

	AfterEachScenario(() => {
		if (folder) rmSync(folder, { recursive: true, force: true });
		folder = version = error = undefined;
	});

	defineSteps(({ Given, When, Then, And }) => {
		Given('the package built by {string}', () => {
			files = JSON.parse(readFileSync(PACKAGE_FILES_PATH, 'utf8')) as string[];
			versions = JSON.parse(readFileSync(PACKAGE_VERSIONS_PATH, 'utf8')) as PackageVersions;
		});
		Then('it contains exactly these files', (_ctx, table: { file: string }[]) => {
			const folders = table.map((row) => row.file).filter((file) => file.endsWith('/'));
			const named = files.map((file) => folders.find((one) => file.startsWith(one)) ?? file);
			expect([...new Set(named)].sort()).toEqual(table.map((row) => row.file).sort());
		});
		And('{string} holds exactly one script for each grammar that the build names', (_ctx, scripts: string) => {
			const expected = codeGrammars(ROOT).map(({ name }) => `${scripts}${name}.js`);
			expect(files.filter((file) => file.startsWith(scripts)).sort()).toEqual(expected.sort());
		});
		Then('it holds no grammar of these languages: {string}', (_ctx, languages: string) => {
			const forbidden = languages.split(', ').map((name) => `extension/dist/code/${name}.js`);
			expect(files.filter((file) => forbidden.includes(file))).toEqual([]);
		});

		const expectTexts = (file: string, libraries: string) => {
			const licences = [...packagedLicences(file)];
			for (const library of libraries.split(', ')) {
				const [, text] = licences.find(([part]) => part.startsWith(`Library: ${library} `)) ?? [];
				expect(text, library).toMatch(TERMS);
			}
		};
		Then('its licence file has a text for each of the libraries {string}', (_ctx, libraries: string) => {
			expectTexts(PACKAGE_LICENCES_PATH, libraries);
		});
		Then('the licence file of the bridge has a text for each of the libraries {string}', (_ctx, libraries: string) => {
			expectTexts(PACKAGE_BRIDGE_LICENCES_PATH, libraries);
		});
		And('its licence file has a text for each grammar in the package, with the address of its source', () => {
			const licences = [...packagedLicences()];
			const inPackage = files.flatMap((file) => /^extension\/dist\/code\/(.*)\.js$/.exec(file)?.[1] ?? []);
			expect(inPackage).not.toHaveLength(0);
			for (const grammar of inPackage) {
				const [part, text] = licences.find(([name]) => name.split(', from ')[0] === `Grammar: ${grammar}`) ?? [];
				expect(text, grammar).toMatch(TERMS);
				// An own grammar has the address at the start of its text.
				expect(`${part}\n${text}`, grammar).toMatch(/^Grammar: .*(, from |\nSource: )https:\/\//);
			}
		});

		let library: string;
		let grammar: string;
		Given('an editor with the library {string} and the grammar {string}', (_ctx, itsLibrary: string, itsGrammar: string) => {
			library = itsLibrary;
			grammar = itsGrammar;
			createLicences(library, grammar);
		});
		And('the licence text of {string} is missing', (_ctx, part: string) => {
			if (part === library) rmSync(join(folder!, `node_modules/${library}/LICENSE`));
			else write('node_modules/tm-grammars/NOTICE', 'Notices\n');
		});
		Given('a bridge with the library {string}', (_ctx, itsLibrary: string) => {
			library = itsLibrary;
			createLicences(library, 'some-grammar');
		});
		When('the licence file of the bridge is made', () => {
			try {
				writeBridgeLicences(folder!, [`node_modules/${library}/index.js`]);
			} catch (caught) {
				error = (caught as Error).message;
			}
		});
		When('the licence file is made', () => {
			const source = 'https://example.com/a.json';
			const file = `node_modules/tm-grammars/grammars/${grammar}.json`;
			try {
				writeLicences(folder!, [`node_modules/${library}/index.js`], [{ name: grammar, aliases: [], embedded: [], file, source }]);
			} catch (caught) {
				error = (caught as Error).message;
			}
		});
		Then('there is no licence file, and the error names {string}', (_ctx, part: string) => {
			expect(error).toContain(part);
			for (const file of [LICENCE_FILE, BRIDGE_LICENCE_FILE]) expect(existsSync(join(folder!, file)), file).toBe(false);
		});

		And('".version" holds at least one pull request', () => {
			// Without one the version would be right even if the markers were ignored.
			expect(readMarkerNames(MARKERS_FOLDER)).not.toHaveLength(0);
		});
		Then('both version numbers in the package are the one worked out from ".version"', () => {
			const source = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as { version: string };
			const expected = packageVersion(source.version, readMarkerNames(MARKERS_FOLDER));
			expect(versions.packageJson).toBe(expected);
			expect(versions.manifest).toBe(expected);
		});
		And('building it did not change "package.json"', () => {
			expect(versions.sourceUnchanged).toBe(true);
		});

		Given('"package.json" says version {string}', (_ctx, text: string) => {
			baseVersion = text;
		});
		And('".version" is {string}', (_ctx, entries: string) => {
			markers = createMarkers(entries);
		});
		When('the package version is worked out', () => {
			try {
				version = packageVersion(baseVersion, readMarkerNames(markers));
			} catch (caught) {
				error = (caught as Error).message;
			}
		});
		Then('the version is {string}', (_ctx, expected: string) => {
			expect(error).toBeUndefined();
			expect(version).toBe(expected);
		});
		Then('there is no version, and the error names each of {string}', (_ctx, named: string) => {
			expect(version).toBeUndefined();
			for (const name of named.split(', ')) {
				// Quoted, so that "pr7" is not found inside another name.
				expect(error).toMatch(new RegExp(`['"\\\\/]${name.replaceAll('.', '\\.')}['"]`));
			}
		});

		Given('an editor that was built', createBuiltEditor);
		And('since then: {string}', async (_ctx, what: string) => {
			await change(what);
			builds = 0;
		});
		When('the editor is built if needed', async () => {
			try {
				await buildEditorIfOutdated({ root: folder!, bundle });
			} catch (caught) {
				error = (caught as Error).message;
			}
		});
		Then('it was built: {string}', (_ctx, built: string) => {
			expect(builds).toBe(built === 'yes' ? 1 : 0);
		});
		And('the build failed with an error that names {string}', (_ctx, named: string) => {
			expect(error).toContain(named);
		});

		let checked: { status: number | null; output: string };
		Given("a copy of the page's script that posts {string}", (_ctx, message: string) => {
			copyPageScript(message);
		});
		When("the page's script is checked", () => {
			const compiler = join(ROOT, 'node_modules/typescript/bin/tsc');
			const run = spawnSync(process.execPath, [compiler, '-p', join(folder!, 'tsconfig.page.json')], { encoding: 'utf8' });
			checked = { status: run.status, output: run.stdout + run.stderr };
		});
		Then('the check passes: {string}', (_ctx, passes: string) => {
			if (passes === 'yes') {
				expect(checked).toEqual({ status: 0, output: '' });
				return;
			}
			expect(checked.status).not.toBe(0);
			// Only for this reason, and in the script.
			expect(checked.output.match(/error TS/g)).toHaveLength(1);
			expect(checked.output).toMatch(/markdownEditorInitScript\.js.*initialised/);
		});

		let commands: string[];
		const { scripts } = JSON.parse(readFileSync(ROOT_PACKAGE_JSON, 'utf8')) as { scripts: Record<string, string> };
		And('{string} is the command {string}', (_ctx, name: string, command: string) => {
			expect(scripts[name]).toBe(command);
		});
		Given('the build commands {string}', (_ctx, names: string) => {
			commands = names.split(', ').map((name) => scripts[name]!);
		});
		Then('each of them runs {string} before anything else', (_ctx, check: string) => {
			for (const command of commands) expect(command.startsWith(`npm run ${check} && `), command).toBe(true);
		});
	});

	registerAllScenarios(feature, Rule);
});
