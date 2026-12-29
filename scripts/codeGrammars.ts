/**
 * The grammars with which the formatted view colours code: a file with the patterns of one language each. They come
 * from `tm-grammars`. The build writes one script for each, so that the page loads only those that it needs.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { type GrammarInfo, grammars, injections } from 'tm-grammars';

/** One grammar of the package, as the page needs to know it. */
export interface CodeLanguage {
	name: string;
	/** Other words for it behind a fence. */
	aliases: string[];
	/** The names of all grammars that have to be there with it. */
	needs: string[];
}

export interface CodeGrammar {
	name: string;
	aliases: string[];
	/** The names of the grammars that it embeds itself. */
	embedded: string[];
	/** From the main folder of the project. */
	file: string;
	/** The web address of its source; an own grammar names it in its licence file. */
	source?: string;
}

/** Where the scripts of the grammars are, from the main folder. */
export const CODE_FOLDER = 'dist/code';

/** The code of these languages stays plain in the view. */
export const LEFT_OUT: readonly string[] = [
	// Nobody may pass them on: no permission was found.
	'dax',
	'dream-maker',
	'kusto',
	'sparql',
	'tcl',
	'ts-tags',
	'tsx-tags',
	'turtle',
	// GPL 2, which may not fit the GPL 3 of Graspmark.
	'v',
	// The engine cannot read its patterns.
	'verse',
];

/** All words behind a fence that mean a language of `LEFT_OUT`. */
export const leftOutWords = (): string[] => [
	...LEFT_OUT,
	...[...grammars, ...injections].filter(({ name }) => LEFT_OUT.includes(name)).flatMap(({ aliases = [] }) => aliases),
];

/** They would need up to 3 MB with the languages that they embed. */
const WITHOUT_EMBEDDED = ['markdown', 'asciidoc', 'org', 'rst', 'wikitext', 'typst', 'latex', 'mdx', 'mdc'];

/**
 * The files of our own grammars. A JSON file holds one grammar, a script holds them in `grammars`. Each takes the
 * place of the grammar with the same scope name, but those of `ADDED`.
 */
const OWN_FILES = ['src/editor/grammars/glsl.json', 'src/editor/grammars/gherkin.js', 'src/editor/grammars/messages.js'];

/** Own grammars of languages that `tm-grammars` does not have. */
const ADDED = ['pull-request'];

const SIZE_LIMIT = 2_500_000;

interface GrammarFile {
	name: string;
	scopeName: string;
	/** Of an own grammar: further words for it behind a fence. */
	aliases?: string[];
}

const load = createRequire(import.meta.url);

/** The grammars of a file. */
const readGrammars = (root: string, file: string): GrammarFile[] =>
	file.endsWith('.js')
		? (load(join(root, file)) as { grammars: GrammarFile[] }).grammars
		: [JSON.parse(readFileSync(join(root, file), 'utf8')) as GrammarFile];

/** The grammars that go into the package. */
export function codeGrammars(root: string): CodeGrammar[] {
	const own = new Map(
		OWN_FILES.flatMap((file) => readGrammars(root, file).map((grammar) => [grammar.scopeName, { file, grammar }] as const))
	);
	const toCodeGrammar = ({ name, scopeName, aliases = [], embedded = [], source }: GrammarInfo): CodeGrammar => {
		const replacement = own.get(scopeName);
		own.delete(scopeName);
		if (replacement) {
			const { file, grammar } = replacement;
			// What the replaced one embeds says nothing about the own one.
			return { name, aliases: [...new Set([...aliases, ...(grammar.aliases ?? [])])], embedded: [], file };
		}
		return {
			name,
			aliases,
			embedded: WITHOUT_EMBEDDED.includes(name) ? [] : embedded,
			file: `node_modules/tm-grammars/grammars/${name}.json`,
			source,
		};
	};
	const all = [...grammars, ...injections].filter(({ name }) => !LEFT_OUT.includes(name)).map(toCodeGrammar);
	const added = [...own.values()].filter(({ grammar }) => ADDED.includes(grammar.name));
	if (own.size > added.length) {
		const files = [...own.values()].filter((one) => !added.includes(one)).map(({ file }) => file);
		throw new Error(`There is no grammar that ${files.join(', ')} can replace.`);
	}
	return [...all, ...added.map(({ file, grammar }) => ({ name: grammar.name, aliases: grammar.aliases ?? [], embedded: [], file }))];
}

/** Stops if a grammar embeds one that is not in the package. */
export function codeLanguages(all: readonly CodeGrammar[]): CodeLanguage[] {
	const byName = new Map(all.map((grammar) => [grammar.name, grammar]));
	return all.map(({ name, aliases }) => {
		// A set also gives what is added to it while it is gone through.
		const found = new Set([name]);
		for (const one of found) {
			for (const embedded of byName.get(one)!.embedded) {
				if (!byName.has(embedded)) throw new Error(`The grammar ${one} embeds ${embedded}, which is not in the package.`);
				found.add(embedded);
			}
		}
		return { name, aliases, needs: [...found].slice(1) };
	});
}

/** Stops if the page would have to load too much for one language. `sizes` has the bytes of each script by its name. */
export function checkSizes(languages: readonly CodeLanguage[], sizes: ReadonlyMap<string, number>): void {
	for (const { name, needs } of languages) {
		const size = [name, ...needs].reduce((sum, one) => sum + sizes.get(one)!, 0);
		if (size > SIZE_LIMIT) {
			throw new Error(`The language ${name} needs ${size} bytes of grammars. More than ${SIZE_LIMIT} are too many.`);
		}
	}
}

/** Puts the grammar into `graspmarkGrammars` of the page. The browser reads JSON faster than the same as code. */
function scriptOf(root: string, { name, file }: CodeGrammar): string {
	const all = readGrammars(root, file);
	// A file of one grammar can name it otherwise than `tm-grammars` does.
	const grammar = all.find((one) => one.name === name) ?? all[0]!;
	const text = JSON.stringify({ ...grammar, name });
	return `(globalThis.graspmarkGrammars??={})[${JSON.stringify(name)}]=JSON.parse(${JSON.stringify(text)});\n`;
}

/** Writes the scripts into an empty `CODE_FOLDER` and returns the languages for the page. */
export function writeCodeGrammars(root: string, all: readonly CodeGrammar[]): CodeLanguage[] {
	const languages = codeLanguages(all);
	const scripts = new Map(all.map((grammar) => [grammar.name, scriptOf(root, grammar)]));
	checkSizes(languages, new Map([...scripts].map(([name, script]) => [name, Buffer.byteLength(script)])));
	const folder = join(root, CODE_FOLDER);
	// A grammar that was left out since the last build must not stay.
	rmSync(folder, { recursive: true, force: true });
	mkdirSync(folder, { recursive: true });
	for (const [name, script] of scripts) writeFileSync(join(folder, `${name}.js`), script);
	return languages;
}
