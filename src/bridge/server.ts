/** The bridge as an MCP server: the tools, what Claude reads about each of them, and what an error may say. */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import * as z from 'zod/v4';
import { STEP_SIGNS } from '../guidedSteps';
import { callingHarness, MOST_MINUTES } from '../harness';
import { elsewhereAnswer, finishAnswer, handOverAnswer, placeAnswer, progressAnswer, settingsAnswer, takeAnswer } from './answers';
import { checkDiagrams } from './diagrams/checkFile';
import { elsewhere } from './elsewhere';
import { finish } from './finish';
import { type CheckDiagrams, handOver } from './handOver';
import { INSTRUCTIONS } from './instructions';
import { fullError, type Outside, Refusal } from './outside';
import { place } from './place';
import { LONGEST_REPORT, LONGEST_STAGE, progress } from './progress';
import { settings } from './settings';
import { take } from './take';
import type { Windows } from './windows';

/** The most that Claude Code allows. It would move a longer answer into a file, and the usual limit is 50,000. */
const LONGEST_ANSWER = 500_000;

const folder = z.string().describe('The absolute path of a folder of the project. A linked working tree of Git counts for its main folder.');
const file = z.string().describe('The absolute path of the question file, as "place" has named it.');
const minutesAfter = z
	.number()
	.optional()
	.describe(`How long you need after the user has done this, in whole minutes from 1 to ${MOST_MINUTES}. The user sees it while you wait. Each call replaces it: without a number, there is no estimate.`);

const DESCRIPTIONS = {
	settings:
		'Tells where the user wants to be asked (askInFile: in a question file or in the chat) and how to draw diagrams (diagrams). Call it before every round of questions, because the user can change the settings at any time.',
	place: `Finds the question file for a piece of work, and counts the round. Call it before you write questions. It writes nothing into the file.
Answers:
- free: write this round into the file. The answer names the file, the round and how the heading has to begin.
- waiting, answered, paused: the last round is not over. Do not write into the file.
- unknown: other works run, and none has this name. The answer lists them.`,
	hand_over: `Hands the round that you have written to the user. It checks the file, writes "waiting for you" into the first line, and opens the page in VS Code. Call it at once after you have written the file. It can be repeated until the answers are read.
It refuses a file with a wrong PlantUML diagram.
The heading has to begin as "place" said, and an empty done box has to be the last line.
Each step of a manual check needs a heading of its own, a line that says what the user sees when it has worked, with the sign ${STEP_SIGNS.expect}, and two tasks: one with the sign ${STEP_SIGNS.ok}, and one with the sign ${STEP_SIGNS.other}. If you have already carried out the step, add a ticked task with the sign ${STEP_SIGNS.checked}.
Answers:
- opened, no window, failed, other protocol: the round counts, and the answer names the command that waits for the user. After all but "opened", the user has to open the file.
- refused: nothing has changed, and the answer gives the reasons.`,
	take: `Reads the answers that the user has sent, and writes "answers read" into the first line of the file. Call it when the command that waits says "answered", and also when you do not need the user in another place any more, see "elsewhere". It can be repeated.
Answers:
- taken: the whole text of the file, and for each step of a manual check: ok, other, both, checked or open, with the remark of the user.
- paused: the user has not sent the answers, or changes them.
- replaced: the file holds other questions.`,
	elsewhere: `Writes into the first line of the question file that you wait for the user in another place, for example in the chat or in a terminal, and gives the signal of a new question. Call it before you wait there, else the file says that you are working. It works only after "take". Call it again for another task. "take", "hand_over" and "finish" end this state.
Answers:
- written: the first line names the place and the task.
- answered, paused, replaced: the first line stays as it is, because the user has changed something.`,
	finish: `Ends a piece of work. The question file then shows the outcome in the place of the questions, the user hears a sound, and the file is free for other questions. Call it only when the user has nothing left to decide. Write all decisions into the files of the project first, because the questions and the answers are gone afterwards.
Answers:
- finished: the file shows the outcome.
- answered, paused, replaced: the file stays as it is, because the user has changed something.`,
	progress: `Records where a piece of work stands, so that the user can see it for all projects. It needs no question file. Call it when a work begins, when its stage changes, and when the work ends without "finish", which ends the record too.
While it is your turn, call it also about every 5 minutes, and before a step that takes longer, with a "report" and "minutesLeft". The user sees all reports and the estimated end. A sign of life of a subagent goes the same way.
What you leave out stays as it was. The tasks are counted in the file, so do not call it for each task.
Answers:
- recorded: this is known of the work now. The answer names the other works of the project, so that you notice a second name for the same work.
- ended: the work has no record any more.
- refused: nothing has changed, and the answer gives the reason.`,
};

/** Carries out one work after the other. A failure does not hold up the next one. */
function oneByOne() {
	let last: Promise<unknown> = Promise.resolve();
	return <T>(work: () => Promise<T>): Promise<T> => {
		const now = last.then(work);
		last = now.catch(() => undefined);
		return now;
	};
}

const textsOf = (texts: string[]): CallToolResult => ({ content: texts.map((text) => ({ type: 'text', text })) });

/**
 * A refusal is a usual answer and not marked as an error, because Claude Code may write errors into its log, and a refusal
 * can name a heading.
 */
async function answered(work: () => Promise<string | string[]>): Promise<CallToolResult> {
	try {
		return textsOf([await work()].flat());
	} catch (error) {
		if (error instanceof Refusal) return textsOf([`refused\n${error.message}`]);
		const text = `The bridge has failed: ${fullError(error)}\n\nNext: Call the tool once more. If it fails again, give the user this error in the chat, and ask your questions there.`;
		return { ...textsOf([text]), isError: true };
	}
}

export function bridgeServer(windows: Windows, outside: Outside, version: string): McpServer {
	const server = new McpServer({ name: 'graspmark', version }, { instructions: INSTRUCTIONS });
	// For all tools that write. Else one could write back what another one has just changed or deleted.
	const inTurn = oneByOne();
	/** The same computer, and which harness has called. */
	const calledWith = ({ _meta }: { _meta?: Record<string, unknown> }): Outside => ({
		...outside,
		harness: callingHarness(server.server.getClientVersion(), { environment: outside.environment, meta: _meta }),
	});
	const check: CheckDiagrams = (path, text) => checkDiagrams(path, text, { program: outside.program, version });

	// An unknown name is refused everywhere. Else a mistyped "isNew" would count as left out.
	server.registerTool(
		'settings',
		{ description: DESCRIPTIONS.settings, inputSchema: z.strictObject({ folder }), annotations: { readOnlyHint: true } },
		(asked) => answered(async () => settingsAnswer(await settings(asked.folder, outside))),
	);
	server.registerTool(
		'place',
		{
			description: DESCRIPTIONS.place,
			inputSchema: z.strictObject({
				folder,
				work: z.string().describe('The name of the piece of work, for example "Guided tests". Use the same name in every round.'),
				pr: z.int().positive().optional().describe('The number of its pull request, as soon as there is one.'),
				isNew: z.boolean().optional().describe('true if the answer was "unknown" and this is another piece of work than those in the list.'),
				headingPattern: z
					.string()
					.describe('How a heading names the work and the round in the user\'s language, with {work} and {n}, for example "{work}, round {n}" or "{work}, {n}. kör".'),
			}),
		},
		(asked, call) => answered(async () => placeAnswer(await inTurn(() => place(asked, calledWith(call))))),
	);
	server.registerTool(
		'hand_over',
		{ description: DESCRIPTIONS.hand_over, inputSchema: z.strictObject({ file, minutesAfter }) },
		(asked, call) => answered(async () => handOverAnswer(await inTurn(() => handOver(asked, windows, calledWith(call), check)))),
	);
	server.registerTool(
		'take',
		{ description: DESCRIPTIONS.take, inputSchema: z.strictObject({ file }), _meta: { 'anthropic/maxResultSizeChars': LONGEST_ANSWER } },
		(asked, call) => answered(async () => takeAnswer(await inTurn(() => take(asked.file, calledWith(call))))),
	);
	server.registerTool(
		'elsewhere',
		{
			description: DESCRIPTIONS.elsewhere,
			inputSchema: z.strictObject({
				file,
				where: z.string().describe('The place in simple English, for example "the terminal".'),
				task: z.string().describe('What the user has to do there, as one sentence in simple English, for example "start the trial".'),
				minutesAfter,
			}),
		},
		(asked, call) => answered(async () => elsewhereAnswer(await inTurn(() => elsewhere(asked, windows, calledWith(call))))),
	);
	server.registerTool(
		'finish',
		{
			description: DESCRIPTIONS.finish,
			inputSchema: z.strictObject({
				file,
				outcome: z
					.string()
					.describe("How the work ended, as Markdown in the user's language: the result, what was decided, and links. No heading and no done box."),
				stillOpen: z
					.array(z.string())
					.describe('Everything that the user still has to decide, for example "the merge". Empty only if nothing is open. If not, nothing is finished.'),
			}),
		},
		(asked) => answered(async () => finishAnswer(await inTurn(() => finish(asked, windows, outside)))),
	);
	server.registerTool(
		'progress',
		{
			description: DESCRIPTIONS.progress,
			inputSchema: z.strictObject({
				folder,
				work: z.string().describe('The name of the piece of work, the same as in "place".'),
				pr: z.int().positive().optional().describe('The number of its pull request, as soon as there is one.'),
				stage: z.string().optional().describe(`What you do now, as one line of up to ${LONGEST_STAGE} characters in the user's language, for example "Implementation".`),
				report: z.string().optional().describe(`One more report, as one line of up to ${LONGEST_REPORT} characters in the user's language: what is finished or what runs now.`),
				minutesLeft: z.number().optional().describe(`Your estimate of the time until you are done, in whole minutes from 1 to ${MOST_MINUTES}.`),
				tasks: z.string().optional().describe('The absolute path of a Markdown file of the project with the tasks as tick boxes.'),
				done: z.boolean().optional().describe('true when the work has ended. If it has a question file, call "finish" instead.'),
			}),
		},
		(asked, call) => answered(async () => progressAnswer(await inTurn(() => progress(asked, calledWith(call))))),
	);
	return server;
}
