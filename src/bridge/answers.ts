/**
 * The answers of the tools as Claude reads them. Each begins with one word for what has happened, and says at its end
 * what Claude does next. They are plain text and no JSON, because JSON would put a backslash in front of each quotation
 * mark of the command, and Claude would copy it.
 */
import type { GuidedStep } from '../guidedSteps';
import type { WaitStep } from './command';
import type { Told } from './elsewhere';
import type { Finished } from './finish';
import type { HandedOver } from './handOver';
import type { Placed, RunningDialogue, TakenFile } from './place';
import type { Recorded } from './progress';
import type { QuestionSettings } from './settings';
import type { Taken } from './take';
import type { Opening } from './windows';

const answer = (is: string, facts: string[], next: string) => [is, ...facts, '', `Next: ${next}`].join('\n');

/** `chat`: what the user has to write there when no command can tell it. */
function waiting(step: WaitStep, chat = 'when the answers are sent'): string {
	if (step.next === 'wait') return `Start exactly this command in the background now:\n${step.command}`;
	return `No command can wait for the user here, because a shell would change the path. Ask the user to write in the chat ${chat}, and call "take" then.`;
}

const PAUSED = 'Do not write into the file, and begin nothing new. Tell the user in the chat that you wait for the next "Send".';
const REPLACED = 'The file holds other questions, and they were not handed over. Call "place" to learn what comes next.';

/** Only in the answers after which it is the turn of Claude. */
const REPORT = 'While it is your turn, call "progress" about every 5 minutes and before a longer step, with a "report" and "minutesLeft", and with the "stage" if it has changed.';

const ASK_IN_FILE: Record<QuestionSettings['askInFile'], string> = {
	whenUseful: 'ask in a file if there are several questions, or if one needs an explanation. Else ask in the chat.',
	always: 'ask every question in a file.',
	onlyWhenAsked: 'ask in a file only if the user asks for it. Else ask in the chat.',
};

const DIAGRAMS: Record<QuestionSettings['diagrams'], string> = {
	plantuml: 'draw diagrams with PlantUML. Use an image only for what PlantUML cannot draw.',
	images: 'use images for diagrams.',
	none: 'use no diagrams.',
};

export function settingsAnswer({ askInFile, diagrams }: QuestionSettings): string {
	const facts = [`askInFile: ${askInFile}. This means: ${ASK_IN_FILE[askInFile]}`, `diagrams: ${diagrams}. This means: ${DIAGRAMS[diagrams]}`];
	return answer('settings', facts, 'To ask in a file, call "place".');
}

/** As the clock of the user shows it, because Claude passes it on. */
function timeOf(milliseconds: number): string {
	const time = new Date(milliseconds);
	const two = (number: number) => String(number).padStart(2, '0');
	const day = [time.getFullYear(), two(time.getMonth() + 1), two(time.getDate())].join('-');
	return `${day} ${two(time.getHours())}:${two(time.getMinutes())}`;
}

const workOf = ({ work, pr }: { work?: string; pr?: number }) => `the work "${work}"${pr === undefined ? '' : `, PR ${pr}`}`;

function takenLine(taken: TakenFile): string {
	const reasons: Record<TakenFile['by'], string> = {
		dialogue: `belongs to ${workOf(taken)}`,
		'tracked by Git': 'is tracked by Git',
		remark: 'is finished, but the user has written into it. Read it',
		unknown: 'does not come from these tools, and somebody can still need it',
	};
	const changed = taken.changed === undefined ? '' : ` Last change: ${timeOf(taken.changed)}.`;
	return `- ${taken.file} ${reasons[taken.by]}.${changed}`;
}

const runningLine = ({ file, round, ...work }: RunningDialogue) => `- ${workOf(work)}, round ${round}: ${file}`;

export function placeAnswer(placed: Placed): string {
	if (placed.is === 'unknown') {
		const facts = ['No file was taken, because no running work has this name. These run:', ...placed.running.map(runningLine)];
		return answer('unknown', facts, 'Call "place" again. If your questions belong to one of these, use its name in "work". If not, set "isNew" to true.');
	}
	const { file, round } = placed;
	const facts = [`file: ${file}`, `round: ${round}`];
	if (placed.is === 'free') {
		const { heading, lower } = placed;
		const others = lower.length === 0 ? [] : ['These files with a lower number are taken:', ...lower.map(takenLine)];
		const tell = lower.length === 0 ? '' : ' Tell the user in the chat which files with a lower number are taken, and that deleting one makes it free.';
		return answer(
			'free',
			[...facts, `The heading begins with exactly "${heading}", and your topic follows it.`, ...others],
			`Replace the whole text of the file with this round, from the heading on. Then call "hand_over", with "minutesAfter": how long you need after the answers. ${REPORT}${tell}`,
		);
	}
	if (placed.is === 'answered') return answer('answered', facts, 'The user has sent answers that nobody has read. Call "take" now.');
	if (placed.next === 'hand_over') {
		return answer('waiting', facts, 'This round is in the file, but it was not handed over. Read the file, and call "hand_over", with "minutesAfter": how long you need after the answers.');
	}
	// The other two tools are only the next step of the two states above.
	const step = placed as WaitStep;
	if (placed.is === 'paused') return answer('paused', [...facts, 'The user is changing the answers.'], `${PAUSED} ${waiting(step)}`);
	return answer('waiting', [...facts, 'The user has not sent this round yet.'], `Do not write into the file. ${waiting(step)}`);
}

const OPEN_IT = 'Say in the chat that the user has to open the file, with a link, and that Shift+Alt+V then shows it in Graspmark.';

/** What has become of the page, and what Claude tells the user. */
function pageLines(opening: Opening): [fact: string, tell: string] {
	switch (opening.is) {
		case 'opened':
			return ['The file is open in VS Code.', 'Say in the chat that questions wait, with a link to the file.'];
		case 'no window':
			return ['No window of VS Code with Graspmark is open, so the user does not see the file.', OPEN_IT];
		case 'failed':
			return ['VS Code did not show the file.', OPEN_IT];
		case 'other protocol':
			return opening.update === 'bridge'
				? ['VS Code did not show the file, because these tools are older than Graspmark.', `${OPEN_IT} Say also that a new Claude session gets the newer tools.`]
				: ['VS Code did not show the file, because Graspmark there is older than these tools.', `${OPEN_IT} Say also that Graspmark needs an update, and VS Code then the command "Developer: Reload Window".`];
	}
}

export function handOverAnswer(handed: HandedOver): string {
	const { file, notChecked = [] } = handed;
	if (handed.is === 'refused') {
		const facts = [`file: ${file}`, 'The user has not got the file, because:', ...handed.reasons.map((reason) => `- ${reason}`), ...notChecked];
		return answer('refused', facts, 'If a reason names a tool, call this tool. Else correct the file and call "hand_over" again.');
	}
	const [fact, tell] = pageLines(handed);
	return answer(handed.is, [`file: ${file}`, `round: ${handed.round}`, fact, ...notChecked], `${tell} ${waiting(handed)}`);
}

const STEP_ANSWERS: Record<GuidedStep['answer'], string> = {
	ok: 'ok',
	other: 'other: the user has seen something else',
	both: 'both: "OK" and "Something else" are ticked, so ask what holds',
	checked: 'checked: you have carried it out, and the user has not answered',
	open: 'open: the user has not answered',
};

function stepLines(steps: (Taken & { is: 'taken' })['steps']): string[] {
	if (steps.length === 0) return [];
	const lines = steps.flatMap(({ heading, answer: given, remark }) => [
		`- "${heading}": ${STEP_ANSWERS[given]}`,
		...(remark ? ['  Remark:', ...remark.split('\n').map((line) => `  ${line}`)] : []),
	]);
	return ['The steps of the manual check:', ...lines];
}

/** Two texts: the next step stands in front of the text of the user, which can be long. */
export function takeAnswer(taken: Taken): string[] {
	const { file } = taken;
	if (taken.is === 'replaced') return [answer('replaced', [`file: ${file}`], REPLACED)];
	if (taken.is === 'paused') {
		return [answer('paused', [`file: ${file}`, 'The done box is not ticked, so the user has not sent the answers.'], `${PAUSED} ${waiting(taken)}`)];
	}
	const facts = [`file: ${file}`, ...(taken.round === undefined ? [] : [`round: ${taken.round}`]), ...stepLines(taken.steps)];
	const next = `${waiting(taken, 'after a correction')}\nIt tells you of a correction. Then work on the answers. ${REPORT} Do not write into the file until "place" gives you the next round.`;
	return [answer('taken', facts, `${next}\n\nThe text of the file follows, as the user has sent it:`), taken.text];
}

export function elsewhereAnswer(told: Told): string {
	const facts = [`file: ${told.file}`];
	if (told.is === 'replaced') return answer('replaced', facts, REPLACED);
	if (told.is === 'answered') return answer('answered', facts, 'The first line stays as it is, because the user has sent a correction. Call "take" now.');
	if (told.is === 'paused') return answer('paused', [...facts, 'The user is changing the answers, so the first line stays as it is.'], `${PAUSED} ${waiting(told)}`);
	const signal =
		told.signal === 'asked'
			? 'The user hears the signal, unless sounds are off.'
			: 'No window of VS Code with Graspmark is open, so there was no signal.';
	return answer(
		'written',
		[...facts, 'The first line of the file names the place and the task.', signal],
		'Write the task into the chat too: what to do, and what the user sees when it has worked. The command that waits for a correction goes on, so do not start it again. For another task, call "elsewhere" again, with "minutesAfter": how long you need after it. When you do not need the user there any more, call "take" again: it changes the first line.',
	);
}

export function finishAnswer(finished: Finished): string {
	const facts = [`file: ${finished.file}`];
	if (finished.is === 'replaced') {
		return answer(
			'replaced',
			facts,
			`${REPLACED} But if the work has ended, ask the user in the chat whether the file can be deleted. When the user has deleted it, call "progress" with the name of the work and with "done" set to true.`,
		);
	}
	if (finished.is === 'answered') return answer('answered', facts, 'The user has sent a correction that you have not read, so the file stays as it is. Call "take" now, and "finish" after the work with it.');
	if (finished.is === 'paused') {
		return answer(
			'paused',
			[...facts, 'The file stays as it is. Either the user is changing the answers, or a window of VS Code holds a change of this file that is not saved.'],
			`${PAUSED} If the user says in the chat that there is nothing to send, ask the user to save the file or to undo the change, and call "finish" again. ${waiting(finished)}`,
		);
	}
	const sound = finished.sound === 'asked' ? 'The user hears the sound for finished work, unless sounds are off.' : 'No window of VS Code with Graspmark is open, so there was no sound.';
	return answer(
		'finished',
		[...facts, 'The file shows the outcome, and it is free for other questions.', sound],
		'Give the results in the chat. A command that still waits for this file ends by itself, and then you do nothing.',
	);
}

export function progressAnswer(told: Recorded): string {
	const others = told.others.length === 0 ? [] : ['Other works that are recorded for this project:', ...told.others.map((other) => `- ${workOf(other)}`)];
	if (told.is === 'ended') {
		const next = 'Go on with what is left. If you have meant one of the other works, call "progress" again with its name.';
		return answer('ended', [`${workOf(told)} has no record any more.`, ...others], others.length === 0 ? 'Go on with what is left.' : next);
	}
	const { work, pr, stage, reports, end, tasks } = told.record;
	const facts = [`work: ${work}`, ...(pr === undefined ? [] : [`pr: ${pr}`]), ...(stage ? [`stage: ${stage.text}`] : []), ...(end ? [`expected end: ${timeOf(end.at)}`] : []), ...(reports ? [`reports: ${reports.length}`] : []), ...(tasks === undefined ? [] : [`tasks: ${tasks}`])];
	const same =
		others.length === 0
			? ''
			: ` If one of the other works is the same piece of work under another name, call "progress" with the name "${work}" and "done", and then again with the other name.`;
	return answer('recorded', [...facts, ...others], `Go on with the work. ${REPORT}${same}`);
}
