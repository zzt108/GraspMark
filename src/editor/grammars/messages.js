/**
 * Our own grammars for commit messages (`git-commit`) and for the texts of pull requests (`pull-request`). Both find the
 * same parts inside a line. The build reads them and writes a script of each, as of every grammar, see
 * `scripts/codeGrammars.ts`. `codeRoles.js` turns their names into roles.
 */

/** The end of a paragraph or a point. A quotation or a bracket without its own end stops here. */
const STOP = '^(?=\\s*$|\\s*(?:(?:[-*+]|\\d+\\.)\\s|#|```|~~~))';

/** From one sign to another, also over the end of a line, with the signs themselves. */
const pair = (open, close, name, patterns = []) => ({ begin: open, end: `${close}|${STOP}`, name, patterns });

const code = pair('`(?=[^`\\s])', '`', 'string.other.code.message');

const quotes = [
	pair('(?<![\\w"])"(?=[^"\\s])', '"', 'string.quoted.double.message'),
	pair('[„“](?=\\S)', '[”“]', 'string.quoted.other.message'),
	// Only in front of a word and with its end in the same line, so that "don't" has no colour.
	pair("(?<![\\w'])'(?=[^'\\s])(?=[^']*'(?!\\w))", "'(?!\\w)", 'string.quoted.single.message'),
];

/** Code and quotation marks inside keep their own colour. */
const inBrackets = [code, ...quotes];
const BRACKET = 'keyword.bracket.message';

const otherBrackets = [
	pair('\\[(?=[^\\s\\]])', '\\]', BRACKET, inBrackets),
	pair('\\{(?=[^\\s}])', '\\}', BRACKET, inBrackets),
	{ match: '<[A-Za-z/][^<>\\n]*>', name: BRACKET },
	// One that ends in a later line. Not behind a word, where "<" means "less than".
	pair('(?<![\\w<])<(?=[A-Za-z][^<>]*$)', '>', BRACKET, inBrackets),
];

const roundBrackets = pair('\\((?=\\S)', '\\)', BRACKET, [
	...inBrackets,
	...otherBrackets,
	// A pair inside a pair: its end must not end the outer one.
	pair('\\(', '\\)', BRACKET, inBrackets),
]);

const words = [
	// A sign of the sentence at the end is not a part of an address or of a path.
	{ match: 'https?://[^\\s)>\\]]*[^\\s)>\\].,;:]', name: 'entity.name.function.url.message' },
	// "PR 19", "#19", "ABC-12".
	{ match: '(?<![\\w/])(?:PR |#)\\d+\\b|\\b[A-Z][A-Z0-9]+-\\d+\\b', name: 'constant.numeric.reference.message' },
	// The number of a commit has letters and digits.
	{ match: '\\b(?=[a-f]*\\d)(?=\\d*[a-f])[0-9a-f]{7,40}\\b', name: 'constant.numeric.commit.message' },
	// A path, or a file name.
	{ match: '(?<![\\w/.`])(?:[\\w.-]+/)+(?:[\\w.*-]*[\\w*])?', name: 'constant.other.path.message' },
	{
		match: '(?<![\\w/.])[\\w-]+(?:\\.[\\w-]+)*\\.(?:ts|tsx|js|jsx|mjs|cs|java|kt|go|rs|py|ps1|sh|json|yml|yaml|toml|xml|html|css|md|txt|feature|puml|svg|png|csproj|sln|vsix)\\b',
		name: 'constant.other.file.message',
	},
	// An option, such as "--slow".
	{ match: '(?<![\\w-])--?[a-zA-Z][\\w-]*', name: 'constant.other.option.message' },
	// A name with dots, such as "File.TextKept".
	{ match: '\\b[A-Z][A-Za-z]+(?:\\.[A-Z][A-Za-z]+)+\\b', name: 'constant.other.name.message' },
	// A number or a version, with its unit.
	{ match: '(?<![\\w.])v?\\d+(?:[.,]\\d+)*(?: ?(?:%|(?:ms|KB|MB|GB|seconds?|minutes?)\\b))?(?!\\w)', name: 'constant.numeric.message' },
	{ match: '->|=>|→', name: 'keyword.list.message' },
];

const inline = [code, ...quotes, roundBrackets, ...otherBrackets, ...words];

/** The sign of a point, also with its tick box. */
const list = {
	match: '^\\s*([-*+]|\\d+\\.)(?=\\s)(?:\\s+(\\[[ xX]\\])(?=\\s))?',
	captures: { 1: { name: 'keyword.list.message' }, 2: { name: 'keyword.list.message' } },
};

const LABEL = 'keyword.label.message';
const labels = [
	// The words in front of a colon at the start of a point.
	{ match: '(?<=^\\s{0,6}(?:[-*+]|\\d+\\.) (?:\\[[ xX]\\] )?)[A-Z][^:.`"(\\n]{0,40}:(?=\\s)', name: LABEL },
	// A whole line that ends with a colon.
	{ match: '^[^\\s#*+-][^:]*:(?=\\s*$)', name: LABEL },
	// Bold words with a colon at their end.
	{ match: '\\*\\*[^*\\n]+:\\*\\*', name: LABEL },
];

const breaking = { match: '^BREAKING[ -]CHANGE:', name: 'markup.deleted.message' };
const comment = { match: '^#.*$', name: 'comment.line.message' };
const TITLE = 'markup.heading.message';

const commit = {
	name: 'git-commit',
	scopeName: 'text.git-commit',
	aliases: ['commit', 'gitcommit'],
	patterns: [
		comment,
		// The first line with text is the title. All that follows it is inside this rule, which never ends.
		{
			begin: '^(?!\\s*$|#)(?:([a-z]+(?:\\([^)\\n]*\\))?!?:)(?=\\s))?\\s*(.*)$',
			beginCaptures: { 1: { name: LABEL }, 2: { name: TITLE } },
			end: '(?!)',
			patterns: [
				comment,
				breaking,
				// A trailer, such as "Reviewed-by: ...".
				{ match: '^[A-Z][\\w-]*-(?:[bB]y|[iI]d): .*$', name: 'comment.line.trailer.message' },
				list,
				...labels,
				...inline,
			],
		},
	],
};

const pullRequest = {
	name: 'pull-request',
	scopeName: 'text.pull-request',
	aliases: ['pr'],
	patterns: [
		// A code block inside stays plain.
		{ begin: '^\\s*(```+|~~~+).*$', end: '^\\s*\\1\\s*$', name: 'meta.fence.message' },
		// A heading, or a line that is all bold.
		{ match: '^#{1,6}\\s.*$|^\\*\\*[^*\\n]*[^*:\\n]\\*\\*(?=\\s*$)', name: TITLE },
		breaking,
		list,
		...labels,
		{ match: '\\*\\*[^*\\n]+\\*\\*', name: 'markup.bold.message' },
		...inline,
	],
};

export const grammars = [commit, pullRequest];
