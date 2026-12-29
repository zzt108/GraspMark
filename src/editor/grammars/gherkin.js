/**
 * Our own grammar for Gherkin, the language of feature files, with English keywords only. The build reads it and writes
 * a script of it, as of every grammar, see `scripts/codeGrammars.ts`. `codeRoles.js` turns its names into roles.
 */

const SECTIONS = 'Feature|Business Need|Ability|Rule|Background|Scenario Outline|Scenario Template|Scenarios|Scenario|Examples|Example';

/** A step with one of these words ends at the next step with a word of its own, at a section and at a line of tags. */
const BLOCK_END = `^(?=\\s*(?:(?:Given|When|Then)(?=\\s|$)|(?:${SECTIONS}):|@))`;

const CONTENT = [{ include: '#comment' }, { include: '#table' }, { include: '#docString' }, { include: '#values' }];

/** A step and all that follows it, also the steps with `And`, `But` or `*`, which take its role. */
function step(word, name) {
	const scope = `keyword.step.${name}.gherkin`;
	return {
		begin: `^\\s*(${word})(?=\\s|$)`,
		beginCaptures: { 1: { name: scope } },
		end: BLOCK_END,
		patterns: [{ match: '^\\s*(And|But|\\*)(?=\\s|$)', captures: { 1: { name: scope } } }, ...CONTENT],
	};
}

const gherkin = {
	name: 'gherkin',
	scopeName: 'text.gherkin.feature',
	patterns: [
		// The title of a feature or a rule is a heading, the one of the others is bold.
		{
			match: '^\\s*((?:Feature|Business Need|Ability|Rule):)\\s*(.*)$',
			captures: { 1: { name: 'keyword.section.gherkin' }, 2: { name: 'markup.heading.gherkin' } },
		},
		{
			match: `^\\s*((?:${SECTIONS}):)\\s*(.*)$`,
			captures: { 1: { name: 'keyword.section.gherkin' }, 2: { name: 'markup.bold.gherkin' } },
		},
		{
			begin: '^\\s*(?=@)',
			end: '$',
			patterns: [{ match: '@[^\\s@]+', name: 'entity.name.tag.gherkin' }, { match: '#.*$', name: 'comment.line.gherkin' }],
		},
		// Without a step above, they count as `Given`.
		{ match: '^\\s*(And|But|\\*)(?=\\s|$)', captures: { 1: { name: 'keyword.step.given.gherkin' } } },
		step('Given', 'given'),
		step('When', 'when'),
		step('Then', 'then'),
		...CONTENT,
	],
	repository: {
		comment: { match: '^\\s*#.*$', name: 'comment.line.gherkin' },
		docString: { begin: '^\\s*("""|```)', end: '^\\s*\\1', name: 'string.quoted.doc.gherkin' },
		// The first row is bold.
		table: {
			begin: '^(\\s*\\|.*)$',
			beginCaptures: { 1: { name: 'markup.bold.gherkin', patterns: [{ include: '#pipe' }] } },
			end: '^(?!\\s*\\|)',
			patterns: [{ include: '#pipe' }, { include: '#values' }],
		},
		pipe: { match: '\\|', name: 'punctuation.table.gherkin' },
		values: {
			patterns: [
				{ match: '<[^<>|\\n]+>', name: 'constant.other.placeholder.gherkin' },
				{ match: '"(?:\\\\.|[^"\\\\])*"', name: 'string.quoted.double.gherkin' },
				{ match: '(?<![\\w.])-?\\d+(?:[.,]\\d+)*%?(?!\\w)', name: 'constant.numeric.gherkin' },
			],
		},
	},
};

export const grammars = [gherkin];
