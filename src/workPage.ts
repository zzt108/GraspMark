/** Writes what the Work Dashboard shows, with all texts finished, and the text in the status bar. Knows neither VS Code nor the disk. */
import type { DashboardCard, DashboardLine, DashboardLink, DashboardPage, DashboardTasks } from './dashboardMessages';
import { sessionLink } from './harness';
import { STOPPED_DAYS } from './workRecord';
import type { Questions, Work, Works } from './works';
import type { Estimate } from './workTimes';

/** In characters. A longer name is cut in the overview. */
const LONGEST_NAME = 40;

/** A text from a file or from a harness, without line ends and other signs that only control something. */
const onOneLine = (text: string) => text.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').trim();

const cut = (text: string) => {
	const signs = Array.from(text);
	return signs.length > LONGEST_NAME ? `${signs.slice(0, LONGEST_NAME).join('').trimEnd()}…` : text;
};

/** As a sentence, if it does not end as one. */
const sentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

/** After so many minutes without activity, the card says how long there has been no news. */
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

function textOfLeftOut(leftOut: number): string {
	if (leftOut === 0) return '';
	return `The data of ${leftOut} ${leftOut === 1 ? 'work' : 'works'} cannot be read and is left out. An update of Graspmark can help.`;
}

function textWithoutWork({ hasFolder, list }: Works): string {
	if (hasFolder && !list.some(({ isOpened }) => isOpened)) return 'No work of the opened folder is known.';
	return list.length === 0 ? 'No work is known.' : '';
}

/** The text in the status bar; nothing before a harness has used the bridge. */
export function statusText({ isBridgeUsed, list }: Works): string | undefined {
	if (!isBridgeUsed) return undefined;
	const waiting = list.filter(({ section }) => section === 'you').length;
	return waiting > 0 ? `Waiting for you: ${waiting}` : 'Work Dashboard';
}

/** So many of the last reports are shown without a click. */
const SHOWN_REPORTS = 3;
/** Invisible signs that turn the direction of writing, or the form of the signs behind them, also beyond their own text. */
const DIRECTION_SIGNS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u206F]/g;

/** A text from a file or from a harness, as the dashboard shows it: on one line, and letter by letter. */
const shown = (text: string) => onOneLine(text.replace(DIRECTION_SIGNS, ''));

/** The harness as a name on a card, and as the first word of a sentence. */
const harnessOf = ({ harness }: Work) => (harness && shown(harness.name)) || 'The agent';

/** "1 hour 30 minutes": an estimate loses nothing, other than a time that has passed. */
function neededText(minutes: number): string {
	const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
	return [hours > 0 && counted(hours, 'hour'), rest > 0 && counted(rest, 'minute')].filter(Boolean).join(' ');
}

function waitingText(since: number, now: number): string {
	const minutes = Math.floor((now - since) / 60_000);
	return `Waiting for ${minutes < 1 ? 'less than a minute' : spanText(minutes)}`;
}

function estimateText(estimate: Estimate | undefined, harness: string, now: number): DashboardCard['estimate'] {
	if (!estimate) return { text: 'No estimate', isOverdue: false };
	if (estimate.is === 'end') return { text: `Estimated end: ${shortTime(estimate.at, now)}`, isOverdue: now > estimate.at };
	const after = estimate.is === 'afterAnswers' ? ' after your answers' : '';
	return { text: `${harness} needs about ${neededText(estimate.minutes)}${after}`, isOverdue: false };
}

/** What the question file says, in a sentence. Nothing when it says no more than that it waits. */
function stateText(questions: Questions, harness: string): string | undefined {
	switch (questions.is) {
		case 'paused':
			return 'Paused. Press Send when you have finished.';
		case 'answered':
			return `You have sent your answers. ${harness} has not read them yet.`;
		case 'written':
			return `${harness} writes new questions.`;
		case 'read':
			return `${harness} has read your answers.`;
		case 'elsewhere':
			return sentence(shown(questions.task));
		case 'waiting': {
			const topic = questions.topic && sentence(shown(questions.topic));
			if (questions.round === undefined) return topic || undefined;
			return topic ? `Round ${questions.round}: ${topic}` : `Round ${questions.round}.`;
		}
	}
}

function tasksText({ count }: NonNullable<Work['tasks']>): DashboardTasks {
	if (count === 'unreadable') return { text: 'The file with the tasks cannot be read.' };
	const { ticked, all, next } = count;
	return { text: `${ticked} of ${all}`, share: ticked / all, next: next && shown(next.title) };
}

function linksOf({ questions, harness, pr, prAddress, folder }: Work, harnessName: string): DashboardLink[] {
	const links: (DashboardLink | false | undefined)[] = [
		questions && { what: 'questions', text: 'Open the questions', isLink: true },
		harness && sessionLink(harness) !== undefined && { what: 'session', text: `Switch to ${harnessName}`, isLink: true },
		pr !== undefined && { what: 'pullRequest', text: `Pull request ${pr}`, isLink: prAddress !== undefined },
		folder !== undefined && { what: 'folder', text: 'Open the folder', isLink: true },
	];
	return links.filter((link) => link !== false && link !== undefined);
}

const withNumber = (project: string, { number }: Work) => `${project}${number === undefined ? '' : `-${number}`}`;
const projectText = (work: Work) => withNumber(shown(work.project), work);
const activityText = ({ activity }: Work, now: number) => `Last activity: ${shortTime(activity, now)}`;

/** The number stands behind the cut, so that a long name of a project keeps it. */
function shortOf(work: Work): DashboardCard['short'] {
	const { project, name, stage, pr } = work;
	return {
		name: `${withNumber(cut(shown(project)), work)}: ${cut(shown(name))}`,
		detail: [stage && cut(shown(stage.text)), pr !== undefined && `PR ${pr}`].filter(Boolean).join(', ') || undefined,
	};
}

function cardOf(work: Work, now: number): DashboardCard {
	const { key, name, section, waitingSince, questions, activity, started, estimate, stage, tasks, reports = [] } = work;
	const harness = harnessOf(work);
	const isWaiting = section === 'you';
	const silent = Math.floor((now - activity) / 60_000);
	return {
		key,
		project: projectText(work),
		name: shown(name),
		short: shortOf(work),
		harness,
		state: questions && stateText(questions, harness),
		waiting: isWaiting && waitingSince !== undefined ? waitingText(waitingSince, now) : undefined,
		silence: !isWaiting && silent >= SILENT_MINUTES ? `No news for ${spanText(silent)}` : undefined,
		started: started === undefined ? undefined : `Started ${shortTime(started, now)}`,
		activity: isWaiting ? undefined : activityText(work, now),
		estimate: estimateText(estimate, harness, now),
		stage: stage && { text: shown(stage.text), told: `told ${shortTime(stage.told, now)}` },
		tasks: tasks && tasksText(tasks),
		reports: reports.map(({ text, told }) => ({ time: shortTime(told, now), text: shown(text) })),
		earlier: Math.max(0, reports.length - SHOWN_REPORTS),
		links: linksOf(work, harness),
	};
}

/** What the Work Dashboard shows, with all texts finished. */
export function dashboardPage(works: Works): DashboardPage {
	const { list, now, leftOut } = works;
	const of = (section: Work['section']) => list.filter((work) => work.section === section);
	const lineOf = (work: Work): DashboardLine => ({
		key: work.key,
		name: `${projectText(work)}: ${shown(work.name)}`,
		activity: activityText(work, now),
	});
	return {
		note: textWithoutWork(works) || undefined,
		waiting: of('you').map((work) => cardOf(work, now)),
		inProgress: of('claude').map((work) => cardOf(work, now)),
		stopped: { title: `No progress for more than ${STOPPED_DAYS} days`, lines: of('stopped').map(lineOf) },
		leftOut: textOfLeftOut(leftOut) || undefined,
	};
}
