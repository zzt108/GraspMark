/** Loads every grammar of the built `dist/code/` as the page does, and stops of the build that no real grammar causes. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript';
import { createShikiPrimitive, type LanguageRegistration } from '@shikijs/primitive';
import { INITIAL } from '@shikijs/vscode-textmate';
import { describe, expect, test } from 'vitest';
import { checkSizes, CODE_FOLDER, codeGrammars, codeLanguages, type CodeGrammar } from '../../scripts/codeGrammars.ts';
import { ROOT } from './paths.ts';

const LINES = ['# a "b" 12', 'if (x == 1) { return <y>; } // z', '- end: \'c\''];

const languages = codeLanguages(codeGrammars(ROOT));

/** The grammar that the script puts into the page. */
function load(name: string): LanguageRegistration {
	const page: { graspmarkGrammars?: Record<string, LanguageRegistration> } = {};
	runInNewContext(readFileSync(join(ROOT, CODE_FOLDER, `${name}.js`), 'utf8'), page);
	return page.graspmarkGrammars![name]!;
}

test('there is one script for each language of the list', () => {
	expect(readdirSync(join(ROOT, CODE_FOLDER)).sort()).toEqual(languages.map(({ name }) => `${name}.js`).sort());
});

test.each(languages)('$name can be read', ({ name, needs }) => {
	const engine = createShikiPrimitive({
		engine: createJavaScriptRegexEngine(),
		langs: [...needs, name].map(load),
		themes: [],
		warnings: false,
	});
	const grammar = engine.getLanguage(name);
	let state = INITIAL;
	for (const line of LINES) {
		const { tokens, ruleStack } = grammar.tokenizeLine(line, state);
		// The parts cover the whole line; the engine counts the line end too.
		expect(tokens.map(({ startIndex, endIndex }) => line.slice(startIndex, endIndex)).join('')).toBe(line);
		state = ruleStack;
	}
});

describe('the build stops', () => {
	const grammar = (name: string, embedded: string[] = []): CodeGrammar => ({ name, aliases: [], embedded, file: '' });

	test('if a grammar embeds one that is left out', () => {
		expect(() => codeLanguages([grammar('a', ['b']), grammar('b', ['kusto'])])).toThrow('b embeds kusto');
	});

	test('if a language needs more than 2.5 MB', () => {
		const two = codeLanguages([grammar('a', ['b']), grammar('b', ['a'])]);
		expect(() => checkSizes(two, new Map([['a', 1_500_000], ['b', 1_000_000]]))).not.toThrow();
		expect(() => checkSizes(two, new Map([['a', 1_500_000], ['b', 1_000_001]]))).toThrow('The language a needs 2500001');
	});
});
