/** Checks PlantUML with the engine of the formatted view. */
import { readFileSync } from 'fs';
import { join } from 'path';
import { runInThisContext } from 'vm';
import { type DiagramError, failed, MAX_SVG_SIZE, NO_ENGINE, NOT_SHOWN, readAnswer, warningsIn } from '../../diagramResult';
import { standInForBrowser } from './browserStandIn';
import type { CheckerNeeds, DiagramChecker, Fault, Verdict } from './checkers';

interface Engine {
	renderToString(
		lines: string[],
		drawn: (svg: string) => void,
		refused: (reason: unknown) => void,
		options: { dark: boolean; maxSvgSize: number }
	): void;
}

/** What the engine reads from the global names of its thread. */
interface EngineNames {
	diagramEngine?: Engine;
	PLANTUML_FILE_LOADER: (path: string, from: string | null, loaded: (file: string, text: string) => void, refuse: (reason: string) => void) => void;
	PLANTUML_STDLIB_LOADER: (name: string, loaded: () => void, refuse: (reason: string) => void) => void;
}
const names = globalThis as unknown as EngineNames;

/** These errors come from a function that the stand-in for the browser does not have. Any other one is a fault of the diagram. */
const OF_STAND_IN = /^(?:java\.lang\.RuntimeException: \(JavaScript\) )?(?:TypeError|ReferenceError)\b/;

/** PlantUML draws them, but no XML may hold them, so the formatted view cannot show the drawing. */
// eslint-disable-next-line no-control-regex
const NOT_IN_XML = /[\0-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/;

/** A library of PlantUML or a web address. The formatted view has neither. */
const FAR = '(?:<|https?://)';
/** What PlantUML says when only this engine lacks something. In front can stand the included file with the line. */
const ONLY_HERE = new RegExp(
	`^(?:.+, line \\d+: )?(?:cannot include ${FAR}|Cannot load theme .+ in ${FAR}|Cannot read: ${FAR}|Cannot import|Diagram not supported by this release|Diagram too large for browser rendering)`
);
/** PlantUML has these kinds, but not this engine. It says the same about a kind with a wrong name. */
const KIND_ELSEWHERE = /^\s*@start(?:ditaa|jcckit)\b/;

function asFault(error: DiagramError, source: string): Fault {
	const isOnlyHere = error.text.startsWith('Unsupported diagram type') ? KIND_ELSEWHERE.test(source) : ONLY_HERE.test(error.text);
	return isOnlyHere ? { ...error, onlyHere: true } : error;
}

const run = (folder: string, file: string) => runInThisContext(readFileSync(join(folder, file), 'utf8'), { filename: file });

/** Throws when the file of the engine is missing or holds something else. */
function engineIn(folder: string): Engine {
	if (!names.diagramEngine) {
		standInForBrowser();
		run(folder, 'diagramEngine.js');
	}
	return names.diagramEngine!;
}

/** The old code that a warning quotes. In the quotes can also be a single sign, which would be found anywhere. */
function oldCodeIn(warning: string): string | undefined {
	const [, replaced] = /instead of '(.*)'/.exec(warning) ?? [];
	return replaced ?? warning.match(/'[^']*'/g)?.map((quoted) => quoted.slice(1, -1)).find((code) => /\w/.test(code));
}

/** The engine does not tell the line of a warning. */
function withLine(warning: string, source: string): DiagramError {
	const code = oldCodeIn(warning);
	if (code === undefined) return { text: warning };
	const lines = source.split('\n');
	const beginning = lines.findIndex((line) => line.trim().startsWith(code));
	const index = beginning >= 0 ? beginning : lines.findIndex((line) => line.includes(code));
	return index >= 0 ? { line: index + 1, text: warning } : { text: warning };
}

async function check(source: string, { engines, readInclude }: CheckerNeeds): Promise<Verdict> {
	let engine: Engine;
	try {
		engine = engineIn(engines);
	} catch {
		return { notChecked: NO_ENGINE.text };
	}
	let hasNoEmoji = false;
	names.PLANTUML_FILE_LOADER = (path, from, loaded, refuse) =>
		void readInclude(path, from ?? undefined).then((found) => (found ? loaded(found.file, found.text) : refuse('')));
	names.PLANTUML_STDLIB_LOADER = (name, loaded, refuse) => {
		// As in the formatted view, no other library is there.
		if (name !== 'emoji.js') return refuse('');
		try {
			run(engines, 'diagramEmoji.js');
		} catch {
			hasNoEmoji = true;
			return refuse('');
		}
		loaded();
	};
	const { svg, reason } = await new Promise<{ svg?: string; reason?: string }>((resolve) => {
		try {
			// The same options as in the formatted view.
			engine.renderToString(source.split('\n'), (svg) => resolve({ svg }), (reason) => resolve({ reason: String(reason) }), {
				dark: false,
				maxSvgSize: MAX_SVG_SIZE,
			});
		} catch (error) {
			resolve({ reason: String(error) });
		}
	});
	if (hasNoEmoji) return { notChecked: NO_ENGINE.text };
	if (svg === undefined) {
		if (OF_STAND_IN.test(reason!)) return { notChecked: `The diagram engine needs something that only a browser has: ${failed(reason!).text}` };
		return { faults: [asFault(failed(reason!), source)] };
	}
	const { error } = readAnswer(svg);
	if (error) return { faults: [asFault(error, source)] };
	if (NOT_IN_XML.test(svg)) return { faults: [NOT_SHOWN] };
	return { faults: warningsIn(svg).map((warning) => withLine(warning, source)) };
}

export const plantUml: DiagramChecker = { check };
