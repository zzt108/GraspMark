/** The pairs of languages that were mixed up in the trial, and others that have signs in common. */
import { expect, test } from 'vitest';
// @ts-expect-error The editor's own script, without types.
import { guessLanguage } from '../../src/editor/guessLanguage.js';

const code = (...lines: string[]) => lines.join('\n');

test.each([
	['java', code('public class A {', '  private String name;', '  public String name() { return name; }', '  private final int size = 1;', '}')],
	['java', code('public class A {', '  public static void main(String[] args) {', '    var a = 1;', '  }', '}')],
	['csharp', code('public class A', '{', '    public string Name { get; set; }', '}')],
	['csharp', code('using System;', 'namespace B;', 'public class A { private String name = ""; }')],
	// No sign of Java, but C# has no "extends".
	[undefined, code('public class A extends B', '{', '    public void f() { var a = 1; }', '    public int b;', '}')],
])('Java and C# are told apart: %s', (language, text) => {
	expect(guessLanguage(text)).toBe(language);
});

test.each([
	['yaml', code('name: a', 'version: 1', 'steps:', '  - run: b')],
	[undefined, code('- one', '- two', '- three')],
	[undefined, code('- Backlog: one', '- Pause: two', '- Colours: three')],
	[undefined, code('Name: a', 'Date: b', 'Place: c')],
	// Two lines are too few.
	[undefined, code('name: a', 'version: 1')],
])('YAML and a list of a text are told apart: %s', (language, text) => {
	expect(guessLanguage(text)).toBe(language);
});

test.each([
	['javascript', code("const a = require('a');", 'console.log(a);')],
	['typescript', code('interface A {', '  b: string;', '}', 'const c: A = { b: "d" };')],
	['typescript', code("import a from 'a';", 'export function b(c: number) {}')],
])('JavaScript and TypeScript are told apart: %s', (language, text) => {
	expect(guessLanguage(text)).toBe(language);
});

test.each([
	['Kotlin', code('const val A = 1', 'const val B = 2')],
	['Rust', code('pub const A: u32 = 1;', 'const B: u32 = 2;')],
	['Go', code('package main', 'const a = 1', 'const b = 2')],
	['Lua', code('local a = 1', 'function b()', 'function c()')],
])('a language with the signs of JavaScript is not taken for it: %s', (_name, text) => {
	expect(guessLanguage(text)).toBe(undefined);
});

test.each([
	['bash', code('git add .', 'git commit -m "a"')],
	['bash', code('# Install the packages.', 'npm ci', 'cd test && npm ci')],
	['powershell', code('$folder = Get-Location', 'Get-ChildItem -Path $folder')],
	[undefined, code('git is a tool for versions.', 'python is a language.')],
	[undefined, code('# Heading', '# Another one')],
])('commands, scripts and sentences are told apart: %s', (language, text) => {
	expect(guessLanguage(text)).toBe(language);
});

test.each([
	code('+-------+      +-------+', '| const |----->| const |', '+-------+      +-------+'),
	code('src', '├── a.ts', '└── b.ts'),
	code('Given the input → When it runs → Then it ends'),
	// Without its lines this would be PowerShell.
	code('┌──────────┐', '│ Get-Item │', '└──────────┘'),
	'',
	code('', '  '),
])('a drawing and an empty block have no language', (text) => {
	expect(guessLanguage(text)).toBe(undefined);
});

test('only the first 10,000 signs count', () => {
	const gherkin = code('', 'Feature: a', 'Given b');
	expect(guessLanguage(`${'a'.repeat(9_970)}${gherkin}`)).toBe('gherkin');
	expect(guessLanguage(`${'a'.repeat(10_000)}${gherkin}`)).toBe(undefined);
});

test('a long block of empty lines does not hold up the view', () => {
	const start = performance.now();
	guessLanguage(`a${'\n'.repeat(9_999)}`);
	guessLanguage(`-- a${'\n  '.repeat(3_000)}SELECT`);
	expect(performance.now() - start).toBeLessThan(200);
});
