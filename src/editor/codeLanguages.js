/** Which word behind a fence means which language, and the loading of the grammars. */
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript';
import { createShikiPrimitive } from '@shikijs/primitive';
import languages from 'graspmark:code-languages';

/** The code behind these words stays plain. They count before the names of the grammars. */
const PLAIN_WORDS = new Set([
	'text',
	'plaintext',
	'txt',
	// Drawn as a diagram, or meant as one.
	'plantuml',
	'puml',
	'mermaid',
	'mmd',
	'csv',
	// Languages that the package leaves out, see `scripts/codeGrammars.ts`.
	'dax',
	'dream-maker',
	'kusto',
	'kql',
	'sparql',
	'tcl',
	'turtle',
	'ts-tags',
	'lit',
	'tsx-tags',
	'v',
	'verse',
]);

const byName = new Map(languages.map((language) => [language.name, language]));
const byWord = new Map(languages.flatMap(({ name, aliases }) => [name, ...aliases].map((word) => [word, name])));

/** The language that this word means: `null` if its code stays plain, `undefined` if nobody knows the word. */
export function languageNamed(word) {
	const lowerCase = word.toLowerCase();
	return PLAIN_WORDS.has(lowerCase) ? null : byWord.get(lowerCase);
}

/** By the name of a grammar, its script on the way: what it brings, or nothing if it failed. */
const scripts = new Map();

/** By the name of a language, its grammar on the way, ready to read; nothing if it failed. */
const grammars = new Map();

let regexEngine;

/** Without the error object: it can hold document text. */
const reportFailure = (name) => console.error(`Graspmark: the grammar ${name} could not be loaded`);

function loadScript(name) {
	return new Promise((resolve, reject) => {
		// The first script with a number is the editor itself. VS Code puts one of its own without a number before it.
		const own = document.querySelector('script[nonce]');
		const script = document.createElement('script');
		script.nonce = own.nonce;
		script.src = new URL(`code/${encodeURIComponent(name)}.js`, own.src).href;
		script.onload = () => resolve(window.graspmarkGrammars[name]);
		script.onerror = reject;
		document.body.append(script);
	});
}

/** Each script is asked for once, also if it fails. */
function scriptOf(name) {
	if (!scripts.has(name)) scripts.set(name, loadScript(name).catch(() => reportFailure(name)));
	return scripts.get(name);
}

async function load(name) {
	const langs = await Promise.all([...byName.get(name).needs, name].map(scriptOf));
	if (!langs.every(Boolean)) return undefined;
	try {
		regexEngine ??= createJavaScriptRegexEngine();
		// In a common engine a grammar that comes later changes the others, and the states read with them.
		return createShikiPrimitive({ engine: regexEngine, langs, themes: [], warnings: false }).getLanguage(name);
	} catch {
		reportFailure(name);
		return undefined;
	}
}

/** Resolves to the grammar of a language that `languageNamed` has given, or to nothing if it cannot be loaded. */
export function grammarOf(name) {
	if (!grammars.has(name)) grammars.set(name, load(name));
	return grammars.get(name);
}
