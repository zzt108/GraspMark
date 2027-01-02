/**
 * The adapter for the hook `PostToolUse` of Claude Code, which runs after Claude has written a file. The exit code says
 * who reads the standard error: with 2 it is Claude, with 1 it is only the user. Without a text nobody is disturbed.
 */
import { promises } from 'fs';
import { checkDiagrams, type RunningBridge } from '../diagrams/checkFile';
import { faultLines, notCheckedLines } from '../diagrams/diagramLines';
import { ifThere, withPatience } from '../outside';

const NOTHING_TO_SAY = { line: '', code: 0 };
const IS_MARKDOWN = /\.(?:md|markdown)$/i;

/** The path of the written file, or nothing when this is no input of the hook. */
function writtenFile(input: string): string | undefined {
	try {
		const path: unknown = JSON.parse(input).tool_input.file_path;
		return typeof path === 'string' ? path : undefined;
	} catch {
		// The error would quote the input, which holds the text of the document.
		return undefined;
	}
}

/** `input` is what Claude Code writes to the standard input. */
export async function runEditHook(input: string, bridge: RunningBridge): Promise<{ line: string; code: number }> {
	const file = writtenFile(input);
	if (file === undefined) return { line: '"check-edit" needs the JSON of the hook "PostToolUse" with "tool_input.file_path" on its standard input.', code: 1 };
	if (!IS_MARKDOWN.test(file)) return NOTHING_TO_SAY;
	const text = await withPatience(() => ifThere(promises.readFile(file, 'utf8')));
	if (text === undefined) return NOTHING_TO_SAY;
	const checked = await checkDiagrams(file, text, bridge);
	// The project may use another program for its diagrams, and Claude would "repair" a correct one.
	const faults = faultLines({ ...checked, faults: checked.faults.filter(({ onlyHere }) => !onlyHere) });
	const lines = [...faults, ...notCheckedLines(checked)];
	if (lines.length === 0) return NOTHING_TO_SAY;
	return { line: [`The check of the PlantUML diagrams in ${file}:`, ...lines].join('\n'), code: faults.length > 0 ? 2 : 1 };
}
