/** Writes the works as the Markdown text of the page "Work". Knows neither VS Code nor the disk. */
import { pathToFileURL } from 'url';
import { bar, fullSquares, onOneLine, workPicture } from './workPicture';
import { STOPPED_DAYS } from './workRecord';
import type { Questions, Work, Works } from './works';

const TITLES: [Work['section'], string][] = [
	['you', '⏳ Waiting for you'],
	['claude', "🛠️ Claude's turn"],
	['stopped', `💤 No progress for more than ${STOPPED_DAYS} days`],
];

/**
 * A text from a file or from Claude, on one line and so that the page shows it letter by letter: without it, a name
 * from another project could make a link or an image. The last three are the signs of addresses without brackets.
 */
function escaped(text: string): string {
	return onOneLine(text).replace(/[\\`*_[\]<>&~^|#]|:(?=\S)|@|(?<=www)\./gi, '\\$&');
}

/** The same at the beginning of a paragraph or of a list item, where a text could begin a list or a line. */
const escapedAtStart = (text: string) => escaped(text).replace(/^(\d{0,9})([-+=.)])/, '$1\\$2');

/** As a sentence, if it does not end as one. */
const sentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

/** `&` would begin a name of HTML such as `&lt;`. */
const addressOf = (file: string) => pathToFileURL(file).href.replace(/&/g, '%26');

const link = (text: string, file: string, line?: number) => `[${text}](<${addressOf(file)}${line === undefined ? '' : `#L${line}`}>)`;

/** After so many minutes without activity, the page says how long Claude has been silent. */
const SILENT_MINUTES = 7;

/** In the time zone of the user. */
function timeText(time: number): string {
	const date = new Date(time);
	const two = (value: number) => String(value).padStart(2, '0');
	const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-');
	return `${day} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** Only the time of the day for a time of today. */
function shortTime(time: number, now: number): string {
	const [day, clock] = timeText(time).split(' ') as [string, string];
	return timeText(now).startsWith(day) ? clock : `${day} ${clock}`;
}

const counted = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;

/** In minutes up to an hour, then in whole hours, then in whole days. */
function spanText(minutes: number): string {
	if (minutes < 60) return counted(minutes, 'minute');
	return minutes < 24 * 60 ? counted(Math.floor(minutes / 60), 'hour') : counted(Math.floor(minutes / (24 * 60)), 'day');
}

/** When Claude expects to be done, and how long there has been no news. */
function newsOf({ estimate, activity }: Work, now: number): string {
	const end = estimate?.is === 'end' ? estimate.at : undefined;
	const silent = Math.floor((now - activity) / 60_000);
	return [
		end !== undefined && `Estimated end: ${shortTime(end, now)}.${now > end ? ' Overdue.' : ''}`,
		silent >= SILENT_MINUTES && `No news for ${spanText(silent)}.`,
	].filter(Boolean).join(' ');
}

/** A list with another sign than that of the details, else Markdown would join the two. */
const reportsOf = ({ reports }: Work, now: number) =>
	(reports ?? []).map(({ text, told }) => `* ${shortTime(told, now)} ${escaped(text)}`).join('\n');

function textOfQuestions(questions: Questions): string {
	switch (questions.is) {
		case 'paused':
			return 'Paused. Press Send when you have finished.';
		case 'answered':
			return 'You have sent your answers. Claude has not read them yet.';
		case 'written':
			return 'Claude writes new questions.';
		case 'read':
			return 'Claude has read your answers.';
		case 'elsewhere':
			return escapedAtStart(sentence(questions.task.trim()));
		case 'waiting': {
			const { round, topic } = questions;
			if (round === undefined) return topic ? escapedAtStart(sentence(topic)) : '';
			return topic ? `Round ${round}: ${escaped(sentence(topic))}` : `Round ${round}.`;
		}
	}
}

const lastActivity = ({ activity }: Work) => `Last activity: ${timeText(activity)}.`;

function paragraphOf(work: Work): string {
	const { section, questions } = work;
	const end = section !== 'you' ? lastActivity(work) : questions && link('Open the questions', questions.file);
	return [questions && textOfQuestions(questions), end].filter(Boolean).join(' ');
}

function textOfTasks({ file, count }: NonNullable<Work['tasks']>): string {
	if (count === 'unreadable') return 'The file with the tasks cannot be read.';
	const { ticked, all, next } = count;
	return `${bar(fullSquares(count), '🟩', '⬜')} ${ticked} of ${all}.${next ? ` Next: ${link(escaped(next.title), file, next.line)}` : ''}`;
}

function detailsOf({ stage, tasks, pr }: Work): string {
	return [
		stage && `- **Stage:** ${escaped(stage.text)} (told ${timeText(stage.told)})`,
		tasks && `- **Tasks:** ${textOfTasks(tasks)}`,
		pr !== undefined && `- **Pull request:** ${pr}`,
	].filter(Boolean).join('\n');
}

const nameOf = ({ project, number, name }: Work) => `${project}${number === undefined ? '' : `-${number}`}: ${name}`;

function blocksOf(section: Work['section'], works: Work[], now: number): string[] {
	if (section === 'stopped') return [works.map((work) => `- ${escapedAtStart(sentence(nameOf(work)))} ${lastActivity(work)}`).join('\n')];
	const ofClaude = (work: Work) => (section === 'claude' ? [newsOf(work, now), reportsOf(work, now)] : []);
	return works.flatMap((work) => [`### ${escaped(nameOf(work))}`, paragraphOf(work), ...ofClaude(work), detailsOf(work)]);
}

function textOfLeftOut(leftOut: number): string {
	if (leftOut === 0) return '';
	return `The data of ${leftOut} ${leftOut === 1 ? 'work' : 'works'} cannot be read and is left out. An update of Graspmark can help.`;
}

function textWithoutWork({ hasFolder, list }: Works): string {
	if (hasFolder && !list.some(({ isOpened }) => isOpened)) return 'No work of the opened folder is known.';
	return list.length === 0 ? 'No work is known.' : '';
}

export function workPage(works: Works): string {
	const sections = TITLES.flatMap(([section, title]) => {
		const own = works.list.filter((work) => work.section === section);
		return own.length > 0 ? [`## ${title}`, ...blocksOf(section, own, works.now)] : [];
	});
	return `${['# Work', workPicture(works.list), textWithoutWork(works), ...sections, textOfLeftOut(works.leftOut)].filter(Boolean).join('\n\n')}\n`;
}

/** The text in the status bar; nothing before Claude has used the bridge. */
export function statusText({ isBridgeUsed, list }: Works): string | undefined {
	if (!isBridgeUsed) return undefined;
	const waiting = list.filter(({ section }) => section === 'you').length;
	return waiting > 0 ? `Waiting for you: ${waiting}` : 'Work';
}

/** Writes the page only when its text differs, so that the place of the reader stays. */
export function pageWriter(write: (page: string) => void): (works: Works) => void {
	let last: string | undefined;
	return (works) => {
		const page = workPage(works);
		if (page !== last) write((last = page));
	};
}
