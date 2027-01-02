/** Records where a piece of work stands, for the Work Dashboard: its stage, its reports, its pull request and
 * its file with tasks. */
import { promises } from 'fs';
import { isAbsolute, resolve } from 'path';
import { isNetworkPath } from '../questionPlaces';
import { isOneLine } from '../stateLine';
import { allRecordsOfWork, type NamedWork, recordsOfWork, type WorkRecord } from '../workRecord';
import { dialoguesOfWork, endedWithoutFile, isSameWork, standOf, TURN } from './dialogue';
import { hashOfPath, type Memory, projectMemory, saveMemory } from './memory';
import { checkedMinutes } from './minutes';
import { calledBy, type Outside, Refusal } from './outside';
import { nameOfAskedWork } from './place';
import { Project } from './project';
import { readQuestions } from './questionFile';
import { projectWorks } from './works';

/** In characters. */
export const LONGEST_STAGE = 60;
export const LONGEST_REPORT = 100;

export interface Progress extends NamedWork {
	/** A folder of the project, also one of a linked working tree. */
	folder: string;
	/** What Claude does now, in the language of the user. */
	stage?: string;
	/** One more thing that Claude has done or does, in the language of the user. */
	report?: string;
	/** How long Claude expects to work until it is done. */
	minutesLeft?: number;
	/** The path of a Markdown file with tasks. */
	tasks?: string;
	/** The work has ended. */
	done?: boolean;
}

/** `others`: the other works that are recorded for this project. */
export type Recorded = { others: NamedWork[] } & ({ is: 'recorded'; record: WorkRecord } | { is: 'ended'; work: string });

/** `what` says what the line is for. */
function checkedLine(name: string, value: string, longest: number, what: string): string {
	const text = value.trim();
	const length = [...text].length;
	if (length === 0 || !isOneLine(text)) throw new Refusal(`"${name}" has to say in one line ${what}. Nothing has changed.`);
	if (length > longest) {
		throw new Refusal(`"${name}" has ${length} characters, and only ${longest} are allowed. Nothing has changed.`);
	}
	return text;
}

async function checkedTasks(tasks: string, project: Project): Promise<string> {
	const refuse = (reason: string) => new Refusal(`"tasks" has to be a Markdown file of this project. ${reason} Nothing has changed.`);
	// First, because already a look at such a path can send the name of the user to the server.
	if (isNetworkPath(tasks)) throw refuse('This path leads to a server.');
	if (!isAbsolute(tasks)) throw refuse('This path is not a full one.');
	if (!/\.md$/i.test(tasks)) throw refuse('The name of this file does not end with ".md".');
	const isFile = await promises.stat(tasks).then((is) => is.isFile(), () => false);
	if (!isFile) throw refuse('This file does not exist.');
	if (!(await project.holds(tasks))) throw refuse('This file lies neither in the main folder nor in a linked working tree.');
	return resolve(tasks);
}

/**
 * While a question file shows a turn of Claude, the work would stay on the page, so only `finish` can end it. `names` are
 * all names that the work has, first the one that Claude has told. It gives the memories whose question file is deleted.
 */
async function checkEnd(project: Project, { names, pr }: { names: string[]; pr?: number }, outside: Outside): Promise<Memory[]> {
	const { last } = await projectMemory(project.main, outside).read();
	const running = last.filter(({ dialogue }) => dialogue.state !== 'finished');
	const hasFileOfPr = pr !== undefined && running.some(({ dialogue }) => dialogue.pr === pr);
	// The name of a record can be that of another work, which has a pull request of its own.
	const isOther = ({ dialogue }: (typeof running)[number]) =>
		hasFileOfPr && dialogue.pr !== undefined && dialogue.pr !== pr && !isSameWork(dialogue.work, names[0]!);
	const found = dialoguesOfWork(running, { names, pr }).filter((one) => !isOther(one));
	const files: string[] = [];
	const deleted: Memory[] = [];
	for (const memory of found) {
		const { dialogue } = memory;
		const text = (await readQuestions(dialogue.file, outside.pause))?.toString('utf8');
		// Another pull request is another work, which can go on.
		if (text === undefined && (pr === undefined || dialogue.pr === undefined || dialogue.pr === pr)) deleted.push(memory);
		if (TURN[standOf(dialogue, text, outside.now())] === 'claude') files.push(dialogue.file);
	}
	if (files.length === 0) return deleted;
	throw new Refusal(
		`The work has a question file that is not finished: ${files[0]}. Call "finish" with this file instead: it ends the work, and the file shows the outcome. Nothing has changed.`,
	);
}

export async function progress(asked: Progress, outside: Outside): Promise<Recorded> {
	const work = nameOfAskedWork(asked.work);
	const project = await Project.of(asked.folder, outside);
	const works = projectWorks(hashOfPath(project.main), outside);
	const stored = await works.read();
	const named = { work, pr: asked.pr };
	const [found] = recordsOfWork(stored, named);
	const othersThan = (own: typeof stored) =>
		stored.filter((one) => !own.includes(one)).map(({ record }) => ({ work: record.work, pr: record.pr }));

	if (asked.done) {
		const belonging = allRecordsOfWork(stored, named);
		const names = [work, ...belonging.map(({ record }) => record.work)];
		const deleted = await checkEnd(project, { names, pr: asked.pr ?? found?.record.pr }, outside);
		await works.remove(named);
		// Else a later work with this name would take over the start and the last Send. A memory with a file stays as it is.
		for (const { path, dialogue } of deleted) await saveMemory({ path, dialogue: endedWithoutFile(dialogue) }, outside);
		return { is: 'ended', work: found?.record.work ?? work, others: othersThan(belonging) };
	}

	const told = outside.now();
	const stage = asked.stage === undefined ? undefined : { text: checkedLine('stage', asked.stage, LONGEST_STAGE, 'what you do now'), told };
	const report =
		asked.report === undefined ? undefined : { text: checkedLine('report', asked.report, LONGEST_REPORT, 'what you have done or do'), told };
	const end = asked.minutesLeft === undefined ? undefined : { at: told + checkedMinutes('minutesLeft', asked.minutesLeft) * 60_000, told };
	const tasks = asked.tasks === undefined ? undefined : await checkedTasks(asked.tasks, project);
	const before = found?.record;
	const record: WorkRecord = {
		project: project.main,
		// It keeps its first name, because the name of its file comes from it.
		work: before?.work ?? work,
		pr: asked.pr ?? before?.pr,
		stage: stage ?? before?.stage,
		reports: report ? [...(before?.reports ?? []), report] : before?.reports,
		end: end ?? before?.end,
		tasks: tasks ?? before?.tasks,
		harness: before?.harness,
		...calledBy(outside),
		// A record of an older bridge has no start, and then nobody knows it.
		started: before ? before.started : told,
		changed: outside.now(),
	};
	await works.save(record, found?.name);
	return { is: 'recorded', record, others: othersThan(found ? [found] : []) };
}
