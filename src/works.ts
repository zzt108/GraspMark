/**
 * The works of all projects, for the Work Dashboard: made out of the memories and the records of the bridge, the question
 * files and the files with the tasks. It only reads. Knows no VS Code. No text of a file goes into a log or an error.
 */
import { createHash } from 'crypto';
import { basename, dirname, join } from 'path';
import { type Dialogue, factsOf, roundIn, type Stand, standInText, standOf, TURN } from './bridge/dialogue';
import { dialogueIn, MEMORY_NAME, ROUNDS_FOLDER } from './bridge/memory';
import { pullRequestAddress, type Repository, repositoryIn } from './githubAddress';
import type { Harness } from './harness';
import { KnownFiles, type LookDisk, lookDisk } from './knownFiles';
import { questionName } from './questionNumber';
import { isNetworkPath, keyOf, liesIn, LOOK_MS } from './questionPlaces';
import { stateLineOf } from './stateLine';
import { type TaskCount, tasksIn } from './taskList';
import { allRecordsOfWork, type NamedWork, projectOfRecord, readRecord, recordsOfWork, STOPPED_DAYS, type WorkRecord, WORKS_FOLDER } from './workRecord';
import { type Estimate, estimateOf, newReports, type SeenDialogue, waitingSince } from './workTimes';

const DAY_MS = 24 * 60 * 60 * 1000;
/** After so many days without activity, a work is not shown any more. */
const GONE_DAYS = 30;
/** In bytes. A longer file with tasks is not read. */
const LONGEST_TASKS = 1024 * 1024;
/** In bytes. Longer settings of Git are not read. */
const LONGEST_SETTINGS = 1024 * 1024;

/** What the question file says about a work. */
export type Questions = { file: string } & (
	| { is: 'paused' | 'answered' | 'written' | 'read' }
	/** `topic` is the whole heading when there is no number of a round. Both are missing when they say nothing new. */
	| { is: 'waiting'; round?: number; topic?: string }
	/** `task`: the place and the task, as the first line of the file says them. */
	| { is: 'elsewhere'; task: string }
);

export interface Work {
	/** Names the work also in the next look, and no other work: two projects can have the same name. */
	key: string;
	/** The name of the project. */
	project: string;
	/** The main folder of the project, if it is known. */
	folder?: string;
	name: string;
	/** The number of the question file. Missing without a question file. */
	number?: string;
	pr?: number;
	/** The address of the pull request, if the project comes from github.com. */
	prAddress?: string;
	/** `stopped`: it is the turn of the harness, and there was no activity for some days. */
	section: 'you' | 'claude' | 'stopped';
	/** Whether it belongs to an opened folder. */
	isOpened: boolean;
	/** The time of the last activity. */
	activity: number;
	/** The harness that has called last for this work. */
	harness?: Harness;
	/** When a harness has told of this work for the first time. Missing for a work that is older than this entry. */
	started?: number;
	/** Since when it waits for the user. Missing when this is not known. */
	waitingSince?: number;
	questions?: Questions;
	stage?: WorkRecord['stage'];
	/** Those since the user first answered the latest round. */
	reports?: WorkRecord['reports'];
	estimate?: Estimate;
	tasks?: { file: string; count: TaskCount | 'unreadable' };
}

export interface Works {
	/** The time of the look. */
	now: number;
	/** Whether a harness has used the bridge on this computer. */
	isBridgeUsed: boolean;
	/** Whether a folder is opened. */
	hasFolder: boolean;
	/** In each section in the order of the page. */
	list: Work[];
	/** How many memories and records cannot be used. */
	leftOut: number;
}

export interface WorkPlaces {
	/** The folder of the bridge. */
	bridge: string;
	/** The paths of the opened folders. */
	opened(): string[];
	/** The question files that Graspmark knows for the sound. */
	questionFiles(): string[];
	now(): number;
}

interface Project {
	dialogues: Dialogue[];
	records: { record: WorkRecord }[];
}

const isText = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => typeof value === 'number';
const isMissingOr = (is: (value: any) => boolean, value: unknown) => value === undefined || is(value);

function isDialogue(value: Dialogue): boolean {
	const isRound = (round: Dialogue['round'] | null) => round !== null && isNumber(round?.number) && isText(round?.beginning);
	const isKnown = (known: Dialogue['known'] | null) => isText(known?.checksum) && isMissingOr(isText, known?.heading);
	return (
		[value.file, value.work, value.state].every(isText) &&
		isNumber(value.changed) &&
		isMissingOr(isNumber, value.pr) &&
		[value.round, value.next].every((round) => isMissingOr(isRound, round)) &&
		isMissingOr(isKnown, value.known)
	);
}

/** Nothing when the text is broken. */
function readDialogue(text: string): Dialogue | 'newer' | undefined {
	let dialogue: Dialogue | undefined;
	try {
		dialogue = dialogueIn(text);
	} catch {
		return 'newer';
	}
	return dialogue && isDialogue(dialogue) ? dialogue : undefined;
}

function readWorkRecord(text: string): WorkRecord | 'newer' | undefined {
	const read = readRecord(text);
	return read.is === 'whole' ? read.record : read.is === 'newer' ? 'newer' : undefined;
}

const projectOfFile = (file: string) => (questionName(basename(file))?.before ?? basename(file).replace(/\.md$/i, '')) || basename(dirname(file));

const withoutSign = (heading: string) => heading.replace(/^#\s+/, '');

/** The place and the task in the first line, as `elsewhere` of the bridge has written them. */
function taskInLine(line: string): string {
	const text = line.replace(/^> ⏳ ?/, '');
	const [whole, bold] = /^\*\*(.*?\.)\*\*(?= |$)/.exec(text) ?? [];
	if (whole === undefined) return text;
	// The bridge has put a backslash before the signs of the place, but not into whole code.
	const place = bold!.replace(/(`+)[^`]+\1(?!`)|\\([`*[<\\])/g, (found, _code, sign?: string) => sign ?? found);
	return place + text.slice(whole.length);
}

function questionsOf(dialogue: Dialogue, stand: Stand, text: string | undefined): Questions | undefined {
	const { file } = dialogue;
	if (stand === 'none') return undefined;
	if (stand === 'read') return dialogue.state === 'read' ? { file, is: stand } : undefined;
	if (stand === 'elsewhere') return { file, is: stand, task: taskInLine(stateLineOf(text!)!) };
	if (stand !== 'waiting') return { file, is: stand };
	const facts = factsOf(text!);
	const { heading } = facts;
	const round = roundIn(dialogue, facts);
	if (!heading) return { file, is: stand, round: round?.number };
	if (!round || !heading.startsWith(round.beginning)) return { file, is: stand, topic: withoutSign(heading) };
	return { file, is: stand, round: round.number, topic: heading.slice(round.beginning.length).trim() };
}

/** The sections of a work of a harness, by its age. Nothing when it is not shown any more. */
function sectionOfAge(age: number): Work['section'] | undefined {
	if (age > GONE_DAYS * DAY_MS) return undefined;
	return age > STOPPED_DAYS * DAY_MS ? 'stopped' : 'claude';
}

/** The records without those that an older bridge, or a failed deletion, has left of a finished work. */
function runningRecords({ dialogues, records }: Project) {
	const ends = dialogues.filter(({ state }) => state === 'finished');
	return records.filter((one) => !ends.some((end) => one.record.changed <= end.changed && recordsOfWork([one], end).length > 0));
}

/** What the entries of the harness say: the last call and the first one. `all` are the memories and the record of one work. */
function callsOf(all: Pick<WorkRecord, 'harness' | 'started'>[]): Pick<Work, 'harness' | 'started'> {
	const [last] = all.flatMap(({ harness }) => harness ?? []).sort((a, b) => b.told - a.told);
	const starts = all.flatMap(({ started }) => started ?? []);
	// One without a start comes from an older bridge, and then nobody knows when the work began.
	return { harness: last, started: starts.length === all.length ? Math.min(...starts) : undefined };
}

/** Of the question file, or else of the project and the name. */
const workKey = (...parts: string[]) => createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16);

/**
 * The works of the opened folder first. Those of a harness keep their order by name, because each report is a new activity
 * and they would change places. The order between the sections does not count.
 */
function inOrder(a: Work, b: Work): number {
	const named = ({ project, name }: Work) => `${project}: ${name}`;
	return (
		Number(b.isOpened) - Number(a.isOpened) ||
		a.section.localeCompare(b.section) ||
		(a.section === 'claude' ? named(a).localeCompare(named(b), undefined, { numeric: true }) : b.activity - a.activity)
	);
}

/** Looks at all works again and again. It remembers what it has read. */
export class WorksLook {
	private readonly memories: KnownFiles<Dialogue | 'newer'>;
	private readonly records: KnownFiles<WorkRecord | 'newer'>;
	private readonly questions: KnownFiles<string>;
	private readonly tasks: KnownFiles<TaskCount>;
	/** By the settings of Git. Nothing else of them is kept, because an address in them can hold a password. */
	private readonly repositories: KnownFiles<Repository>;
	private running: { works: Promise<Works>; isForPage: boolean } | undefined;

	constructor(
		private readonly places: WorkPlaces,
		private readonly disk: LookDisk = lookDisk,
	) {
		this.memories = new KnownFiles(disk, readDialogue);
		this.records = new KnownFiles(disk, readWorkRecord);
		this.questions = new KnownFiles(disk, (text) => text);
		this.tasks = new KnownFiles(disk, tasksIn, LONGEST_TASKS);
		this.repositories = new KnownFiles(disk, repositoryIn, LONGEST_SETTINGS);
	}

	/**
	 * Before a harness has used the bridge, a look finds only the question files of the scripts, and only if it is for the
	 * page. Who asks while a look runs gets the result of this look, unless it finds too little. It fails when a folder of
	 * the bridge cannot be read.
	 */
	look(isForPage = true): Promise<Works> {
		const { running } = this;
		if (running && (running.isForPage || !isForPage)) return running.works;
		const look = () => this.lookNow(isForPage);
		// Two looks at once would mix up what they know of the files.
		const works = running ? running.works.then(look, look) : look();
		const own = (this.running = { works, isForPage });
		const end = () => {
			if (this.running === own) this.running = undefined;
		};
		works.then(end, end);
		return works;
	}

	private async lookNow(isForPage: boolean): Promise<Works> {
		const rounds = join(this.places.bridge, ROUNDS_FOLDER);
		const works = join(this.places.bridge, WORKS_FOLDER);
		const memoryNames = await this.disk.names(rounds);
		const recordNames = await this.disk.names(works);
		const hasFolder = this.places.opened().length > 0;
		const isBridgeUsed = memoryNames !== undefined || recordNames !== undefined;
		if (!isBridgeUsed && !isForPage) return { now: this.places.now(), isBridgeUsed: false, hasFolder, list: [], leftOut: 0 };

		const files = [this.memories, this.records, this.questions, this.tasks, this.repositories];
		files.forEach((known) => known.begin());
		const projects = new Map<string, Project>();
		const projectOf = (hash: string) => {
			if (!projects.has(hash)) projects.set(hash, { dialogues: [], records: [] });
			return projects.get(hash)!;
		};
		const { last, leftOut: lostMemories } = await this.readMemories(rounds, memoryNames ?? [], projectOf);
		const lostRecords = await this.readRecords(works, recordNames ?? [], projectOf);
		const { list, onServers } = await this.worksOf(projects, last);
		list.push(...(await this.otherQuestions(last)));
		files.forEach((known) => known.end());
		list.sort(inOrder);
		return { now: this.places.now(), isBridgeUsed, hasFolder, list, leftOut: lostMemories + lostRecords + onServers };
	}

	/** Puts the dialogues into their projects, and gives the last one of each question file. */
	private async readMemories(folder: string, names: string[], projectOf: (hash: string) => Project) {
		/** By the hash of the question file. */
		const last = new Map<string, { number: number; project: string; dialogue?: Dialogue; isLost: boolean }>();
		for (const name of names) {
			const [, project, file, digits] = MEMORY_NAME.exec(name) ?? [];
			if (!project || !file) continue;
			const { value, misses } = await this.memories.see(join(folder, name));
			const dialogue = value === 'newer' ? undefined : value;
			if (dialogue) projectOf(project).dialogues.push(dialogue);
			const number = Number(digits);
			// A new memory is half written for a moment.
			if (number > (last.get(file)?.number ?? 0)) last.set(file, { number, project, dialogue, isLost: !dialogue && (value === 'newer' || misses > 1) });
		}
		return {
			last: [...last.values()].flatMap(({ project, dialogue }) => (dialogue ? [{ project, dialogue }] : [])),
			leftOut: [...last.values()].filter(({ isLost }) => isLost).length,
		};
	}

	/** Puts the records into their projects, and gives the number of those that cannot be used. */
	private async readRecords(folder: string, names: string[], projectOf: (hash: string) => Project): Promise<number> {
		let leftOut = 0;
		for (const name of names) {
			const project = projectOfRecord(name);
			if (!project) continue;
			const { value, misses } = await this.records.see(join(folder, name));
			if (value !== undefined && value !== 'newer') projectOf(project).records.push({ record: value });
			else if (value === 'newer' || misses > 1) leftOut++;
		}
		return leftOut;
	}

	private async worksOf(projects: Map<string, Project>, last: { project: string; dialogue: Dialogue }[]) {
		const list: Work[] = [];
		let onServers = 0;
		for (const [hash, project] of projects) {
			/** Dialogues whose file says nothing about the work. They still show when it had an activity. */
			const silent: Dialogue[] = [];
			/** The others. Without a stand, the file lies on a server and is not read. */
			const running: (Omit<SeenDialogue, 'stand'> & { stand?: Stand })[] = [];
			for (const { project: ofProject, dialogue } of last) {
				if (ofProject !== hash || dialogue.state === 'finished') continue;
				if (isNetworkPath(dialogue.file)) {
					running.push({ dialogue });
					continue;
				}
				const { value: text, time } = await this.questions.see(dialogue.file);
				const stand = standOf(dialogue, text, this.places.now());
				if (stand === 'none') silent.push(dialogue);
				else running.push({ dialogue, stand, text, time });
			}

			const records = runningRecords(project);
			const taken = new Set<{ record: WorkRecord }>();
			/** The pull request comes before the name, so a name gets no record with one of these. */
			const prs = new Set(running.map(({ dialogue }) => dialogue.pr));
			/** The record that counts for a work. No other work gets it, and none of the others that belong to this work. */
			const take = (work: NamedWork) => {
				const isFree = ({ record: { pr } }: { record: WorkRecord }) => pr === undefined || pr === work.pr || !prs.has(pr);
				const free = records.filter((one) => !taken.has(one) && isFree(one));
				allRecordsOfWork(free, work).forEach((one) => taken.add(one));
				return recordsOfWork(free, work)[0]?.record;
			};
			for (const { dialogue, stand, text, time } of running) {
				const record = take(dialogue);
				if (!stand) {
					onServers++;
					continue;
				}
				const times = [dialogue.changed, ...(stand === 'answered' && time !== undefined ? [time] : [])];
				list.push(...(await this.workOf({ seen: { dialogue, stand, text, time }, record, silent: [], times })));
			}
			for (const one of [...records].sort((a, b) => b.record.changed - a.record.changed)) {
				if (taken.has(one)) continue;
				const { record } = one;
				take(record);
				const own = silent.filter((dialogue) => recordsOfWork([{ record }], dialogue).length > 0);
				const times = own.map(({ changed }) => changed);
				list.push(...(await this.workOf({ record, silent: own, times })));
			}
		}
		return { list, onServers };
	}

	/** One work; none when it had no activity for a long time. */
	private async workOf({ seen, record, silent, times }: {
		/** The memory whose question file shows the work. Without it there is a record. */
		seen?: SeenDialogue;
		record?: WorkRecord;
		/** The other memories of the work. */
		silent: Dialogue[];
		/** The activities that the record does not know. */
		times: number[];
	}): Promise<Work[]> {
		const dialogue = seen?.dialogue;
		const isForUser = seen !== undefined && TURN[seen.stand] === 'user';
		const all: SeenDialogue[] = [...(seen ? [seen] : []), ...silent.map((one) => ({ dialogue: one, stand: 'none' as const }))];
		const { tasks, changed } = await this.tasksOf(record?.tasks);
		const activity = Math.max(...times, ...(record ? [record.changed] : []), ...(changed === undefined ? [] : [changed]));
		const section = isForUser ? 'you' : sectionOfAge(this.places.now() - activity);
		if (!section) return [];
		const isLater = record !== undefined && (!dialogue || record.changed > dialogue.changed);
		const folder = record?.project ?? dialogue?.project;
		const pr = isLater ? (record.pr ?? dialogue?.pr) : (dialogue?.pr ?? record?.pr);
		return [{
			key: dialogue ? workKey(keyOf(dialogue.file)) : workKey(keyOf(record!.project), record!.work.trim().toLowerCase()),
			folder,
			project: record ? basename(record.project) || record.project : projectOfFile(dialogue!.file),
			name: (dialogue ?? record!).work,
			number: dialogue && questionName(dialogue.file)?.number,
			pr,
			prAddress: await this.addressOf(pr, folder),
			section,
			isOpened: this.isOpened(dialogue?.file, record?.project),
			activity,
			...callsOf([...all.map((one) => one.dialogue), ...(record ? [record] : [])]),
			waitingSince: seen && waitingSince(seen),
			questions: seen && questionsOf(seen.dialogue, seen.stand, seen.text),
			stage: record?.stage,
			reports: newReports(record, all),
			estimate: estimateOf(record, all),
			tasks,
		}];
	}

	private async addressOf(pr: number | undefined, folder: string | undefined): Promise<string | undefined> {
		if (pr === undefined || folder === undefined || isNetworkPath(folder)) return undefined;
		const { value: repository } = await this.repositories.see(join(folder, '.git', 'config'));
		return repository && pullRequestAddress(repository, pr);
	}

	private async tasksOf(file: string | undefined): Promise<{ tasks?: Work['tasks']; changed?: number }> {
		if (file === undefined) return {};
		if (isNetworkPath(file)) return { tasks: { file, count: 'unreadable' } };
		const { value: count, time: changed } = await this.tasks.see(file);
		if (count?.all === 0) return { changed };
		return { tasks: { file, count: count ?? 'unreadable' }, changed };
	}

	/** The question files without a running memory in which the user has the turn. */
	private async otherQuestions(last: { dialogue: Dialogue }[]): Promise<Work[]> {
		const isFinished = ({ dialogue }: { dialogue: Dialogue }) => dialogue.state === 'finished';
		const running = new Set(last.filter((one) => !isFinished(one)).map(({ dialogue }) => keyOf(dialogue.file)));
		const files = [...last.filter(isFinished).map(({ dialogue }) => dialogue.file), ...this.places.questionFiles()];
		const list: Work[] = [];
		for (const [key, file] of new Map(files.map((one) => [keyOf(one), one]))) {
			if (running.has(key) || isNetworkPath(file)) continue;
			const { value: text, time } = await this.questions.see(file);
			const is = text === undefined ? undefined : standInText(text);
			if (!is) continue;
			const { heading } = factsOf(text!);
			list.push({
				key: workKey(key),
				project: projectOfFile(file),
				name: heading ? withoutSign(heading) : basename(file),
				number: questionName(file)?.number,
				section: 'you',
				isOpened: this.isOpened(file),
				activity: time ?? 0,
				questions: { file, is },
			});
		}
		return list;
	}

	private isOpened(questions?: string, project?: string): boolean {
		return this.places.opened().some(
			(folder) =>
				(questions !== undefined && liesIn(questions, folder)) ||
				(project !== undefined && (liesIn(project, folder) || liesIn(folder, project))),
		);
	}
}

/**
 * Looks until the function that it gives is called. The next look begins some seconds after the end of the last one,
 * also if that one has failed.
 */
export function keepLooking(look: () => Promise<Works>, report: (works: Works) => void, pause: (milliseconds: number) => Promise<void>): () => void {
	let isStopped = false;
	void (async () => {
		while (!isStopped) {
			try {
				const works = await look();
				if (!isStopped) report(works);
			} catch {
				// The page stays as it is. No text of a file goes into a message.
			}
			if (!isStopped) await pause(LOOK_MS);
		}
	})();
	return () => {
		isStopped = true;
	};
}
