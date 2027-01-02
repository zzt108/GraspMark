/**
 * Reads the answers of PlantUML: a drawing or an error, its message and line, its warnings, and the text for the
 * clipboard. PlantUML draws most errors as a picture. Pure: the editor and the bridge both use it.
 */

/** How long PlantUML may take for one diagram: a source can be a program that never ends. */
export const LIMIT_MS = 10_000;
/** The largest width and height of a drawing. The default of the engine, 8192, refuses a long sequence. */
export const MAX_SVG_SIZE = 32_768;

export interface DiagramError {
	/** In the source of the block, counted from 1. Missing when it is not known. */
	line?: number;
	text: string;
	/** There is nothing to copy for an AI chat. */
	withoutCopy?: boolean;
}

/** Either a drawing or the error that its picture shows. */
export type Answer = { svg: string; error?: undefined } | { svg?: undefined; error: DiagramError };

const TEXT = /<text\b([^>]*)>([^<]*)<\/text>/g;
const PLACE = /^\[From (.*) \(line (\d+)\) \]$/;
const NO_DATA = /^Your data does not sound like .* data$/;
const UNSUPPORTED = 'Diagram not supported by this release of PlantUML';
/** What the engine calls the source of the block. */
const SOURCE = 'textarea';
/** What the engine calls every included file that has a `@startuml` of its own. */
const UNNAMED_FILE = 'desc2';
/** The yellow box above the diagram with the texts that follow it. A handwritten one is no `rect`. No theme changes its colours. */
const WARNING_BOX = /fill="#FFFFCC" stroke="#FFDD88" stroke-width="3"(?:\/>|><\/\w+>)((?:<text\b[^>]*>[^<]*<\/text>)+)/;
/** The form of the texts in that box. A correct diagram can hold the same words. */
const WARNING_FORM = ['x="10"', 'font-size="10"', 'font-family="monospace"'];
/** The lines of one warning are 12 to 14 apart, which depends on the font. Before the next warning it is 10 more. */
const WARNING_GAP = 18;

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const withoutEntities = (text: string) => text.replace(/&(lt|gt|quot|apos|amp);/g, (_all, name: string) => ENTITIES[name]);

/** The texts of the picture in their order, read only as far as they are asked for. */
function* textsOf(svg: string) {
	// Of its own, because it remembers its place.
	const pattern = new RegExp(TEXT);
	for (let found = pattern.exec(svg); found; found = pattern.exec(svg)) {
		const [, attributes, text] = found;
		yield { text: withoutEntities(text), attributes };
	}
}

/** The error in this picture, or `undefined` for a drawing. */
function errorIn(svg: string): DiagramError | undefined {
	const texts = textsOf(svg);
	const first = texts.next().value?.text ?? '';
	if (first.startsWith(UNSUPPORTED)) return { text: first };
	const second = texts.next().value?.text;
	if (second === undefined) return NO_DATA.test(first) ? { text: first } : undefined;
	if (!first.startsWith('PlantUML version ')) return undefined;

	// First the place of the error, then that of each including file.
	const places: { name: string; line: number }[] = [];
	for (let found = PLACE.exec(second); found; found = PLACE.exec(texts.next().value?.text ?? '')) {
		places.push({ name: found[1], line: Number(found[2]) });
	}
	if (places.length === 0) return undefined;
	const message = Array.from(texts)
		.filter(({ attributes }) => attributes.includes('fill="#FF0000"'))
		.map(({ text }) => text.trim())
		.join(' ');
	// Without the source at the end, the engine does not tell the line in the block.
	const line = places[places.length - 1].name === SOURCE ? places.pop()!.line : undefined;
	if (places.length === 0) return { line, text: message };
	const [file] = places;
	const name = file.name === UNNAMED_FILE ? 'An included file' : file.name;
	return { line, text: `${name}, line ${file.line}: ${message}` };
}

export function readAnswer(svg: string): Answer {
	const error = errorIn(svg);
	return error ? { error } : { svg };
}

/** What PlantUML warns about above this drawing, for example old syntax. Each warning is one text. */
export function warningsIn(svg: string): string[] {
	const warnings: string[] = [];
	let last = -Infinity;
	for (const { text, attributes } of textsOf(WARNING_BOX.exec(svg)?.[1] ?? '')) {
		if (!WARNING_FORM.every((part) => attributes.includes(` ${part}`))) break;
		const y = Number(/ y="([\d.]+)"/.exec(attributes)?.[1]);
		if (y - last < WARNING_GAP) warnings.push(`${warnings.pop()} ${text}`);
		else warnings.push(text);
		last = y;
	}
	return warnings;
}

/** The error for a reason that came without a picture. */
export const failed = (reason: string): DiagramError => ({ text: reason.replace(/^java\.lang\.RuntimeException: /, '') });

/** The browser refuses the picture, for example because of a character that no XML may hold. */
export const NOT_SHOWN: DiagramError = { text: 'The drawing cannot be shown.' };
export const TOO_LONG: DiagramError = { text: `PlantUML did not finish in ${LIMIT_MS / 1000} seconds.` };

/** Says nothing about the source, so there is nothing to copy. */
export const NO_ENGINE: DiagramError = { text: 'The diagram engine could not be loaded.', withoutCopy: true };

export const shownMessage = ({ line, text }: DiagramError) => (line === undefined ? text : `Line ${line}: ${text}`);

/** The message and the source as Markdown, for an AI chat. */
export function copiedText({ line, text }: DiagramError, source: string): string {
	const place = line === undefined ? '' : ` in line ${line}`;
	const message = text.replace(/\s+/g, ' ').replace(/`/g, "'");
	const longest = Math.max(2, ...(source.match(/`+/g) ?? []).map((ticks) => ticks.length));
	const fence = '`'.repeat(longest + 1);
	return `PlantUML error${place}: ${message}\n\n${fence}plantuml\n${source}\n${fence}\n`;
}
