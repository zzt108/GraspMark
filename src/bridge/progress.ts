/** Records where a piece of work stands, for the page "Work": its stage, its pull request and its file with tasks. */
import { promises } from 'fs';
import { isAbsolute, resolve } from 'path';
import { isNetworkPath } from '../questionPlaces';
import { isOneLine } from '../stateLine';
import { allRecordsOfWork, type NamedWork, recordsOfWork, type WorkRecord } from '../workRecord';
import { type Dialogue, factsOf, isSameWork, lookAt, standOf } from './dialogue';
import { hashOfPath, projectMemory } from './memory';
import { type Outside, Refusal } from './outside';
import { nameOfAskedWork } from './place';
import { Project } from './project';
import { readQuestions } from './questionFile';
import { projectWorks } from './works';

const LONGEST_STAGE = 60;

export interface Progress extends NamedWork {
	/** A folder of the project, also one of a linked working tree. */
	folder: string;
	/** What Claude does now, in the language of the user. */
	stage?: string;
	/** The path of a Markdown file with tasks. */
	tasks?: string;
	/** The work has ended. */
	done?: boolean;
}

/** `others`: the other works that are recorded for this project. */
export type Recorded = { others: NamedWork[] } & ({ is: 'recorded'; record: WorkRecord } | { is: 'ended'; work: string });

function checkedStage(stage: string): string {
	const text = stage.trim();
	const length = [...text].length;
	if (length === 0 || !isOneLine(text)) throw new Refusal('"stage" has to say in one line what you do now. Nothing has changed.');
	if (length > LONGEST_STAGE) {
		throw new Refusal(`"stage" has ${length} characters, and only ${LONGEST_STAGE} are allowed. Nothing has changed.`);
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

/** The dialogue of a work that goes on, found in the order of `place`. `names` are all names that the work has. */
async function questionsOf(project: Project, { names, pr }: { names: string[]; pr?: number }, outside: Outside) {
	const running: { dialogue: Dialogue; text?: string }[] = [];
	for (const { dialogue } of (await projectMemory(project.main, outside).read()).last) {
		if (dialogue.state === 'finished') continue;
		const text = (await readQuestions(dialogue.file, outside.pause))?.toString('utf8');
		const look = lookAt(dialogue, text === undefined ? undefined : factsOf(text), outside.now());
		if (look !== 'over') running.push({ dialogue, text });
	}
	return (
		(pr === undefined ? undefined : running.find(({ dialogue }) => dialogue.pr === pr)) ??
		running.find(({ dialogue }) => names.some((name) => isSameWork(name, dialogue.work)))
	);
}

/** While the question file shows a turn of Claude, the work would stay on the page, so only `finish` can end it. */
async function checkEnd(project: Project, work: { names: string[]; pr?: number }, outside: Outside): Promise<void> {
	const found = await questionsOf(project, work, outside);
	if (!found || !['answered', 'written', 'read'].includes(standOf(found.dialogue, found.text, outside.now()))) return;
	throw new Refusal(
		`The work has a question file that is not finished: ${found.dialogue.file}. Call "finish" with this file instead: it ends the work, and the file shows the outcome. Nothing has changed.`,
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
		await checkEnd(project, { names, pr: asked.pr ?? found?.record.pr }, outside);
		await works.remove(named);
		return { is: 'ended', work: found?.record.work ?? work, others: othersThan(belonging) };
	}

	const stage = asked.stage === undefined ? undefined : { text: checkedStage(asked.stage), told: outside.now() };
	const tasks = asked.tasks === undefined ? undefined : await checkedTasks(asked.tasks, project);
	const before = found?.record;
	const record: WorkRecord = {
		project: project.main,
		// It keeps its first name, because the name of its file comes from it.
		work: before?.work ?? work,
		pr: asked.pr ?? before?.pr,
		stage: stage ?? before?.stage,
		tasks: tasks ?? before?.tasks,
		changed: outside.now(),
	};
	await works.save(record, found?.name);
	return { is: 'recorded', record, others: othersThan(found ? [found] : []) };
}
