/**
 * Reads the answers of PlantUML: a drawing or an error, its message and line, and the text for the
 * clipboard. PlantUML draws most errors as a picture. Pure.
 */

const TEXT = /<text\b([^>]*)>([^<]*)<\/text>/g;
const PLACE = /^\[From (.*) \(line (\d+)\) \]$/;
const NO_DATA = /^Your data does not sound like .* data$/;
const UNSUPPORTED = 'Diagram not supported by this release of PlantUML';
/** What the engine calls the source of the block. */
const SOURCE = 'textarea';
/** What the engine calls every included file that has a `@startuml` of its own. */
const UNNAMED_FILE = 'desc2';

const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const withoutEntities = (text) => text.replace(/&(lt|gt|quot|apos|amp);/g, (_all, name) => ENTITIES[name]);

/** The texts of the picture in their order, read only as far as they are asked for. */
function* textsOf(svg) {
	for (const [, attributes, text] of svg.matchAll(TEXT)) {
		yield { text: withoutEntities(text), isRed: attributes.includes('fill="#FF0000"') };
	}
}

/** The error in this picture, or `undefined` for a drawing. */
function errorIn(svg) {
	const texts = textsOf(svg);
	const first = texts.next().value?.text ?? '';
	if (first.startsWith(UNSUPPORTED)) return { text: first };
	const second = texts.next().value?.text;
	if (second === undefined) return NO_DATA.test(first) ? { text: first } : undefined;
	if (!first.startsWith('PlantUML version ')) return undefined;

	// First the place of the error, then that of each including file.
	const places = [];
	for (let found = PLACE.exec(second); found; found = PLACE.exec(texts.next().value?.text ?? '')) {
		places.push({ name: found[1], line: Number(found[2]) });
	}
	if (places.length === 0) return undefined;
	const message = Array.from(texts)
		.filter(({ isRed }) => isRed)
		.map(({ text }) => text.trim())
		.join(' ');
	// Without the source at the end, the engine does not tell the line in the block.
	const line = places[places.length - 1].name === SOURCE ? places.pop().line : undefined;
	if (places.length === 0) return { line, text: message };
	const [file] = places;
	const name = file.name === UNNAMED_FILE ? 'An included file' : file.name;
	return { line, text: `${name}, line ${file.line}: ${message}` };
}

/** `{ svg }` for a drawing, `{ error }` for the picture of an error. An error has a `text`, and a `line` if it is known. */
export function readAnswer(svg) {
	const error = errorIn(svg);
	return error ? { error } : { svg };
}

/** The error for a reason that came without a picture. */
export const failed = (reason) => ({ text: reason.replace(/^java\.lang\.RuntimeException: /, '') });

/** The browser refuses the picture, for example because of a character that no XML may hold. */
export const NOT_SHOWN = { text: 'The drawing cannot be shown.' };
export const TOO_LONG = { text: 'PlantUML did not finish in 10 seconds.' };

/** Says nothing about the source, so there is nothing to copy. */
export const NO_ENGINE = { text: 'The diagram engine could not be loaded.', withoutCopy: true };

export const shownMessage = ({ line, text }) => (line === undefined ? text : `Line ${line}: ${text}`);

/** The message and the source as Markdown, for an AI chat. */
export function copiedText({ line, text }, source) {
	const place = line === undefined ? '' : ` in line ${line}`;
	const message = text.replace(/\s+/g, ' ').replace(/`/g, "'");
	const longest = Math.max(2, ...(source.match(/`+/g) ?? []).map((ticks) => ticks.length));
	const fence = '`'.repeat(longest + 1);
	return `PlantUML error${place}: ${message}\n\n${fence}plantuml\n${source}\n${fence}\n`;
}
