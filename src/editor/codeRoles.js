/** What a part of a code is, from the names that its grammar gives it. */

/**
 * The beginnings of the names. `null` is a known name for a part with the colour of the text. It also ends the role of
 * what is around it, such as a variable inside a string.
 */
const ROLES = new Map(
	Object.entries({
		comment: 'comment',
		'keyword.command.rem': 'comment',

		keyword: 'keyword',
		storage: 'keyword',
		'variable.language': 'keyword',

		string: 'string',
		'keyword.operator.negation.regexp': 'string',
		'keyword.operator.or.regexp': 'string',
		'keyword.operator.quantifier.regexp': 'string',

		constant: 'number',
		'keyword.other.unit': 'number',
		'support.constant': 'number',

		'entity.name.tag.yaml': 'property',
		'entity.other.attribute-name': 'property',
		'keyword.other.definition.ini': 'property',
		'meta.object-literal.key': 'property',
		'support.type.property-name': 'property',
		'support.type.vendored.property-name': 'property',
		'variable.other.key.toml': 'property',

		'entity.name.command': 'function',
		'entity.name.function': 'function',
		'support.function': 'function',
		'variable.function': 'function',

		'entity.name.class': 'type',
		'entity.name.namespace': 'type',
		'entity.name.package': 'type',
		'entity.name.scope-resolution': 'type',
		'entity.name.section': 'type',
		'entity.name.tag': 'type',
		'entity.name.type': 'type',
		'entity.other.inherited-class': 'type',
		'storage.modifier.import.java': 'type',
		'storage.modifier.package.java': 'type',
		'storage.type.annotation.java': 'type',
		'storage.type.generic.java': 'type',
		'storage.type.java': 'type',
		'storage.type.object.array.java': 'type',
		'support.class': 'type',
		'support.type': 'type',

		'markup.deleted': 'deleted',
		'markup.inserted': 'inserted',

		'entity.name.section.markdown': 'heading',
		'markup.heading': 'heading',
		'markup.bold': 'bold',
		'markup.italic': 'italic',
		'markup.inline.raw': 'snippet',
		'markup.underline.link': 'link',
		'string.other.link': 'link',
		'punctuation.definition.list.begin.markdown': 'list',
		'fenced_code.block.language': 'sign',
		'meta.separator.markdown': 'sign',

		// Of our own grammar for Gherkin.
		'keyword.section.gherkin': 'section',
		'keyword.step.given.gherkin': 'given',
		'keyword.step.when.gherkin': 'when',
		'keyword.step.then.gherkin': 'then',
		'punctuation.table.gherkin': 'sign',

		// Of our own grammars for commit messages and pull requests.
		'markup.heading.message': 'title',
		'keyword.label.message': 'label',
		'keyword.list.message': 'marker',
		'markup.deleted.message': 'breaking',

		interpolated: null,
		'keyword.operator': null,
		'markup.fenced_code': null,
		'meta.embedded': null,
		'meta.interpolation': null,
		'meta.template': null,
		'punctuation.separator.key-value': null,
		source: null,
		variable: null,
	})
);

/** The role of the longest beginning that is known; `undefined` if none is. */
function roleOfName(name) {
	for (let start = name; start; start = start.slice(0, Math.max(start.lastIndexOf('.'), 0))) {
		if (ROLES.has(start)) return ROLES.get(start);
	}
	// All signs of Markdown but those of a list.
	return name.startsWith('punctuation.') && name.endsWith('.markdown') ? 'sign' : undefined;
}

/**
 * The role of a part, or nothing for one with the colour of the text. `names` go from the most general one to the most
 * exact one, `text` is the part itself.
 */
export function roleOf(names, text) {
	for (const name of names.toReversed()) {
		const role = roleOfName(name);
		if (role === undefined) continue;
		// Many grammars call words such as `and` and `new` the same as signs such as `+`.
		return role === null && name.startsWith('keyword.operator') && /[a-z]{2}/i.test(text) ? 'keyword' : role;
	}
	return null;
}
