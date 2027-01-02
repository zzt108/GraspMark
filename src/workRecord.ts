/**
 * The record of a piece of work, in the folder `works` of the bridge: what Claude has told of it with the tool
 * `progress`. The bridge writes the records, and the Work Dashboard reads them. Knows no disk.
 */
import { createHash } from 'crypto';
import { isSameWork } from './bridge/dialogue';
import { type NewEntries, withoutWrongEntries } from './harness';

/** The number for the form of `WorkRecord` on the disk. A change that an older program cannot read needs a new one. */
export const RECORD_FORM = 1;

/** A work that waits for Claude has no progress if it had no activity for more days than these. */
export const STOPPED_DAYS = 7;

/** The folder of the records, inside the one of the bridge. */
export const WORKS_FOLDER = 'works';

/** What names a piece of work inside a project. */
export interface NamedWork {
	work: string;
	/** The number of its pull request, once it exists. */
	pr?: number;
}

/** It holds no text of a document. */
export interface WorkRecord extends NamedWork, Pick<NewEntries, 'harness' | 'started'> {
	/** The main folder of the project. */
	project: string;
	/** What Claude does now, in the language of the user, and the time at which Claude has told it. */
	stage?: { text: string; told: number };
	/** All that Claude has reported about the work, the oldest first. */
	reports?: { text: string; told: number }[];
	/** The time at which Claude expects to be done, and the time at which Claude has told it. */
	end?: { at: number; told: number };
	/** The path of the Markdown file with the tasks. */
	tasks?: string;
	/** The time of the last change of this record. */
	changed: number;
}

/** What the text of a record holds. `newer`: a later version has written it. */
export type ReadRecord = { is: 'whole'; record: WorkRecord } | { is: 'newer' } | { is: 'broken' };

const isText = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => typeof value === 'number';

/** A text together with the time at which Claude has told it. */
function isTold(value: unknown): boolean {
	const { text, told } = (value ?? {}) as Record<string, unknown>;
	return isText(text) && isNumber(told);
}

function isEnd(value: unknown): boolean {
	const { at, told } = (value ?? {}) as Record<string, unknown>;
	return isNumber(at) && isNumber(told);
}

function isRecord(value: object): value is WorkRecord {
	const { project, work, pr, stage, reports, end, tasks, changed } = value as Record<string, unknown>;
	return (
		[project, work].every(isText) &&
		isNumber(changed) &&
		(pr === undefined || isNumber(pr)) &&
		(stage === undefined || isTold(stage)) &&
		(reports === undefined || (Array.isArray(reports) && reports.every(isTold))) &&
		(end === undefined || isEnd(end)) &&
		(tasks === undefined || isText(tasks))
	);
}

export function readRecord(text: string): ReadRecord {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return { is: 'broken' };
	}
	if (typeof value !== 'object' || value === null) return { is: 'broken' };
	const { form, ...record } = value as { form?: unknown };
	if (isNumber(form) && form > RECORD_FORM) return { is: 'newer' };
	const right = withoutWrongEntries(record);
	return form === RECORD_FORM && isRecord(right) ? { is: 'whole', record: right } : { is: 'broken' };
}

export const textOfRecord = (record: WorkRecord) => JSON.stringify({ form: RECORD_FORM, ...record }, null, '\t');

/** `project` is the hash that `hashOfPath` gives for the main folder. Names that count as the same give the same file. */
export function recordFileName(project: string, work: string): string {
	return `${project}-${createHash('sha256').update(work.trim().toLowerCase()).digest('hex').slice(0, 16)}`;
}

/** The hash of the project in the name of a record; nothing for any other file, such as a temporary one. */
export const projectOfRecord = (name: string) => /^([0-9a-f]{16})-[0-9a-f]{16}$/.exec(name)?.[1];

/**
 * The records that belong to a piece of work, out of all records of its project. The first one counts: the pull request
 * comes before the name, as in `place`, and a later change before an earlier one.
 */
export function recordsOfWork<T extends { record: WorkRecord }>(ofProject: T[], { work, pr }: NamedWork): T[] {
	const isOfPr = ({ record }: T) => pr !== undefined && record.pr === pr;
	return ofProject
		.filter((one) => isOfPr(one) || isSameWork(one.record.work, work))
		.sort((a, b) => Number(isOfPr(b)) - Number(isOfPr(a)) || b.record.changed - a.record.changed);
}

/**
 * The same, and also the records that have the pull request of the first one. They are of the same work, although `work`
 * says nothing about a pull request. The order of `recordsOfWork` does not count here.
 */
export function allRecordsOfWork<T extends { record: WorkRecord }>(ofProject: T[], work: NamedWork): T[] {
	const [first] = recordsOfWork(ofProject, work);
	return first ? recordsOfWork(ofProject, { work: work.work, pr: work.pr ?? first.record.pr }) : [];
}
