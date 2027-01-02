/**
 * What the bridge stores of the harness that does a work, and how the newer entries of a memory or a record are read.
 * The bridge writes them, and the Work Dashboard reads them. Knows no disk.
 */
import { adapterOf, type HarnessCall } from './harnesses';

/** In characters. A longer name of a harness is cut. */
const LONGEST_NAME = 40;
/** The longest time that a harness can tell, in minutes: a day. */
export const MOST_MINUTES = 24 * 60;

/** The harness that calls the bridge. */
export interface Harness {
	/** The name for the user, on one line. */
	name: string;
	/** The name with which it introduces itself to an MCP server. */
	client: string;
	/** The id of its session. It never goes into a log or an error. */
	session?: string;
}

/** What names a round of a work. */
interface OfRound {
	round: number;
	pr?: number;
}

/**
 * The entries that came with the Work Dashboard. All can be missing: an older bridge does not write them, and it drops
 * them from a record.
 */
export interface NewEntries {
	/** The harness that has called last for this work, and the time of its call. */
	harness?: Harness & { told: number };
	/** The time at which a harness has told of this work for the first time. Missing if the work is older than this entry. */
	started?: number;
	/** The main folder of the project. */
	project?: string;
	/** The time since when the user has the turn. */
	asked?: number;
	/** The time at which the user has sent the answers of this round for the first time. */
	sent?: OfRound & { at: number };
	/** How many minutes the harness needs after the answers of this round. */
	needs?: OfRound & { minutes: number };
}

const isText = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const entriesOf = (value: unknown) => (value ?? {}) as Record<string, unknown>;

/** On one line, and not too long. */
const shortLine = (text: string) => [...text.replace(/[\s\p{Cc}]+/gu, ' ').trim()].slice(0, LONGEST_NAME).join('').trim();
const isShortLine = (value: unknown) => isText(value) && value !== '' && shortLine(value) === value;

export const isMinutes = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MOST_MINUTES;

function isHarness(value: unknown): boolean {
	const { name, client, session, told } = entriesOf(value);
	return isShortLine(name) && isShortLine(client) && (session === undefined || isText(session)) && isNumber(told);
}

function isOfRound(value: unknown): boolean {
	const { round, pr } = entriesOf(value);
	return isNumber(round) && (pr === undefined || isNumber(pr));
}

const FORMS: Record<keyof NewEntries, (value: unknown) => boolean> = {
	harness: isHarness,
	started: isNumber,
	project: isText,
	asked: isNumber,
	sent: (value) => isOfRound(value) && isNumber(entriesOf(value).at),
	needs: (value) => isOfRound(value) && isMinutes(entriesOf(value).minutes),
};

/** The same without the newer entries that have a wrong form. Everything else in the file still counts. */
export function withoutWrongEntries<T extends object>(value: T): T {
	const isWrong = ([name, entry]: [string, unknown]) => Object.entries(FORMS).some(([known, isRight]) => known === name && !isRight(entry));
	return Object.fromEntries(Object.entries(value).filter((one) => !isWrong(one))) as T;
}

/** `client` is what the harness says of itself in the handshake. Nothing if that is no name. */
export function callingHarness(client: { name: string; title?: string } | undefined, call: HarnessCall): Harness | undefined {
	const adapter = client && adapterOf(client.name);
	const name = adapter?.title ?? (shortLine(client?.title ?? '') || shortLine(client?.name ?? ''));
	if (!client || !name) return undefined;
	const session = adapter?.sessionOf(call);
	const isSession = isText(session) && adapter!.session.test(session);
	return { name, client: shortLine(client.name) || name, ...(isSession ? { session } : {}) };
}

/** The address that opens the session in the app of its harness. Nothing if there is no session, or not exactly an id. */
export function sessionLink({ client, session }: Harness): string | undefined {
	const adapter = adapterOf(client);
	return adapter && session !== undefined && adapter.session.test(session) ? adapter.linkOf(session) : undefined;
}
