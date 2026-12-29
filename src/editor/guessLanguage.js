/**
 * Guesses the language of a code block from its code, only from signs that hardly any other language has. Without
 * such a sign the answer is nothing, and the block stays plain: wrong colours are worse than none.
 */

/** So many signs from the start count. */
const MOST_SIGNS = 10_000;

/** Lines and corners of a drawing, and arrows. A code with a line that ends like code is no drawing. */
const DRAWING = /[│├└─┌▼►→]|^[ \t]*\+--/m;
const CODE_END = /[;{}][ \t]*$/m;

const PROGRAMS = { sh: 'bash', bash: 'bash', zsh: 'bash', python: 'python', python3: 'python', node: 'javascript', pwsh: 'powershell' };
const FIRST_LINE_OF_SCRIPT = /^#!.*\b(bash|sh|zsh|python3?|node|pwsh)\b/;

const count = (text, pattern) => (text.match(pattern) ?? []).length;

/**
 * Signs of JavaScript and TypeScript, at least two. The patterns for the start of a line take spaces and tabs only:
 * with line ends too, a long block of empty lines would hold up the view.
 */
const SCRIPT_SIGN =
	/^[ \t]*(import .+ from ['"].+['"];?|import \{|export (default |const |function |class |interface |type )|const [\w{}[\], ]+(: .+)? = |interface \w+ \{|(async )?function \w+\()|\brequire\(['"]|\bconsole\.(log|error)\(|\bmodule\.exports\b/gm;
/** Languages that have some of these signs too: Lua, Dart, Go, Rust, Kotlin, Zig and PHP. */
const OTHER_THAN_SCRIPT = /^[ \t]*(local|func|fn|pub|impl|package) |\bfinal \w|\bval \w|@import\(|<\?php/m;

const isScript = (text) => count(text, SCRIPT_SIGN) >= 2 && !OTHER_THAN_SCRIPT.test(text);

function isJson(text) {
	try {
		JSON.parse(text);
		return true;
	} catch {
		return false;
	}
}

/** In this order: the first rule that fits wins. Each gets the text and its lines with text. */
const RULES = [
	['json', (text) => /^\s*[[{]/.test(text) && isJson(text)],
	['diff', (text) => /^(diff --git |@@ -\d+(,\d+)? \+\d+)/m.test(text)],
	[
		'gherkin',
		(text) =>
			/^[ \t]*(Feature|Scenario|Scenario Outline|Rule|Background):/m.test(text) && /^[ \t]*(Given|When|Then) /m.test(text),
	],
	['xml', (text) => /^\s*(<\?xml|<!DOCTYPE|<[\w:.-]+(\s[^<>]*)?>)/.test(text) && /(<\/[\w:.-]+>|\/>)$/.test(text.trimEnd())],
	[
		'java',
		(text) =>
			/;[ \t]*$/m.test(text) &&
			/^[ \t]*(import (java|javax|org|com|android)\.[\w.]*\*?;|package [\w.]+;|@Override\b)|\bSystem\.out\.|\bpublic static void main\(String|\b(private|protected|public) (static )?final \w|\bthrows [A-Z]\w*Exception\b/m.test(
				text
			),
	],
	[
		'csharp',
		(text) =>
			count(
				text,
				/^[ \t]*(using [\w.]+;|namespace [\w.]+|\[[A-Z]\w+(\(.*\))?\]|(public|private|internal|protected) (static |sealed |async |override |readonly |partial |abstract |virtual )*(class|record|interface|enum|string|bool|int|void|Task|var|I?[A-Z]\w+)\b.*)/gm
			) >= 2 &&
			/(\{ get; |^[ \t]*\{[ \t]*$|;[ \t]*$)/m.test(text) &&
			!/^[ \t]*(def|function|fun|import .* from) /m.test(text) &&
			// Java writes `String`, and has these words.
			!/\b(final|extends|implements|throws) /.test(text) &&
			/\b(get;|string|var|namespace|using|async Task)\b|=>/.test(text),
	],
	[
		'powershell',
		(text) =>
			(/(^|[ \t(|])(Get|Set|New|Remove|Write|Test|Invoke|Start|Stop|Copy|Import|Add|Out|Select|Where|ForEach|Join|Move)-[A-Z][a-zA-Z]+/m.test(text) ||
				/^[ \t]*(\$\w+ = |\$env:)/m.test(text)) &&
			/-[A-Z]\w+|\$env:/.test(text) &&
			// A list in a text, or a code of another language that names a command.
			!/^[ \t]*[-*] /m.test(text) &&
			!/^(import|const|def|class) /m.test(text),
	],
	[
		'python',
		(text) =>
			count(text, /^[ \t]*(def \w+\(.*\).*:|class \w+(\(.*\))?:|from [\w.]+ import .+|import [\w.]+( as \w+)?|if __name__.*:)[ \t]*$/gm) >= 2,
	],
	[
		'typescript',
		(text) => isScript(text) && /\binterface \w+[^\n{]*\{|^[ \t]*(export )?(type \w+(<[^>\n]*>)? =|enum \w+)|[\w)\]?]: (string|number|boolean|void|unknown|never|any)\b|\bimport type\b|\bas const\b/m.test(text),
	],
	['javascript', isScript],
	['sql', (text) => /^\s*(SELECT\b[^;]+\bFROM\s+\w|INSERT INTO \w|CREATE (TABLE|INDEX|VIEW) |ALTER TABLE )/.test(text.replace(/^[ \t]*--.*$/gm, ''))],
	[
		'bash',
		(text, lines) =>
			// Commands, comments and lines with the prompt sign, and not only comments.
			count(text, /^[ \t]*(\$ )?(#.*|(sudo )?(git|npm|npx|cd|curl|docker|dotnet|pip|mkdir|echo|export|cp|mv|chmod|node|python|gh|ls|cat|grep|apt|brew) [\w./"'$~@-].*)$/gm) >=
				lines.length * 0.8 &&
			count(text, /^[ \t]*#/gm) < lines.length &&
			// A sentence that begins like a command, such as "git is a tool.".
			!lines.some((line) => !/^\s*#/.test(line) && /[a-z]{2}[.!?]\s*$/i.test(line)) &&
			// A path of Windows.
			!/\\\w+\\/.test(text),
	],
	[
		'yaml',
		(_text, lines) =>
			lines.length >= 3 &&
			lines.every((line) => /^\s*(- )?[\w.-]+:( .*)?$|^\s*- .+|^\s*#/.test(line)) &&
			// A list of a text has no keys, or keys with a capital letter.
			lines.filter((line) => /^\s*(- )?[a-z][\w-]*:( |$)/.test(line)).length >= lines.length * 0.7,
	],
];

/** The word for the language of this code, as it can stand behind a fence; nothing if the signs are not clear. */
export function guessLanguage(code) {
	const text = code.slice(0, MOST_SIGNS);
	if (DRAWING.test(text) && !CODE_END.test(text)) return undefined;
	const lines = text.split('\n').filter((line) => line.trim());
	if (!lines.length) return undefined;
	const program = FIRST_LINE_OF_SCRIPT.exec(lines[0])?.[1];
	if (program) return PROGRAMS[program];
	return RULES.find(([, fits]) => fits(text, lines))?.[0];
}
